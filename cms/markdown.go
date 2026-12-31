package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"

	chromahtml "github.com/alecthomas/chroma/v2/formatters/html"
	"github.com/microcosm-cc/bluemonday"
	"github.com/pocketbase/pocketbase/core"
	"github.com/yuin/goldmark"
	highlighting "github.com/yuin/goldmark-highlighting/v2"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/renderer/html"
	"github.com/yuin/goldmark/text"
)

type Heading struct {
	Depth int    `json:"depth"`
	Slug  string `json:"slug"`
	Text  string `json:"text"`
}

var (
	mdEngine = goldmark.New(
		goldmark.WithExtensions(
			extension.GFM,
			highlighting.NewHighlighting(
				highlighting.WithFormatOptions(
					chromahtml.WithClasses(true),
					chromahtml.ClassPrefix("hl-"),
				),
			),
		),
		goldmark.WithParserOptions(
			parser.WithAutoHeadingID(),
		),
		goldmark.WithRendererOptions(
			html.WithUnsafe(),
		),
	)

	tableOpenRe  = regexp.MustCompile(`<table(\s[^>]*)?>`)
	tableCloseRe = regexp.MustCompile(`</table>`)
	preOpenRe    = regexp.MustCompile(`<pre(\s[^>]*)?>`)
	sanitizer    = buildSanitizer()
)

func buildSanitizer() *bluemonday.Policy {
	p := bluemonday.UGCPolicy()
	p.AllowAttrs("id").OnElements("h1", "h2", "h3", "h4", "h5", "h6")
	p.AllowAttrs("class").Matching(regexp.MustCompile(`^[a-zA-Z0-9_\-\s]+$`)).OnElements(
		"div", "pre", "code", "span", "table", "figure", "figcaption", "img",
	)
	p.AllowAttrs("role", "tabindex", "aria-label").OnElements("div")
	p.AllowAttrs("tabindex").OnElements("pre")
	p.AllowAttrs("loading", "width", "height", "decoding").OnElements("img")
	p.AllowElements("figure", "figcaption", "mark", "kbd", "details", "summary")
	return p
}

// RenderMarkdown converts Markdown to sanitized HTML matching atalariq.dev's
// `.wide` scrollable table convention and Chroma CSS classes, and extracts
// headings for the "On this page" outline.
func RenderMarkdown(src string) (string, []Heading, error) {
	if strings.TrimSpace(src) == "" {
		return "", []Heading{}, nil
	}

	rawBytes := []byte(src)
	ctx := parser.NewContext()
	doc := mdEngine.Parser().Parse(text.NewReader(rawBytes), parser.WithContext(ctx))

	headings := make([]Heading, 0)
	_ = ast.Walk(doc, func(n ast.Node, entering bool) (ast.WalkStatus, error) {
		if !entering {
			return ast.WalkContinue, nil
		}
		if h, ok := n.(*ast.Heading); ok {
			slug := ""
			if idVal, exists := h.AttributeString("id"); exists {
				switch v := idVal.(type) {
				case []byte:
					slug = string(v)
				case string:
					slug = v
				}
			}
			var label bytes.Buffer
			collectText(h, rawBytes, &label)
			headings = append(headings, Heading{
				Depth: h.Level,
				Slug:  slug,
				Text:  strings.TrimSpace(label.String()),
			})
		}
		return ast.WalkContinue, nil
	})

	var buf bytes.Buffer
	if err := mdEngine.Renderer().Render(&buf, rawBytes, doc); err != nil {
		return "", nil, fmt.Errorf("render markdown: %w", err)
	}

	// Wrap tables in `.wide` scrollable container and make `<pre>` focusable
	// for keyboard scrolling (mirrors src/lib/wide.mjs).
	wrapped := tableOpenRe.ReplaceAllString(buf.String(), `<div class="wide" role="group" tabindex="0" aria-label="Table"><table$1>`)
	wrapped = tableCloseRe.ReplaceAllString(wrapped, `</table></div>`)
	wrapped = preOpenRe.ReplaceAllString(wrapped, `<pre tabindex="0"$1>`)

	safe := sanitizer.Sanitize(wrapped)
	return safe, headings, nil
}

func collectText(n ast.Node, src []byte, out *bytes.Buffer) {
	for child := n.FirstChild(); child != nil; child = child.NextSibling() {
		switch c := child.(type) {
		case *ast.Text:
			out.Write(c.Segment.Value(src))
			if c.SoftLineBreak() {
				out.WriteByte(' ')
			}
		case *ast.CodeSpan:
			collectText(c, src, out)
		default:
			collectText(child, src, out)
		}
	}
}

func registerMarkdownHooks(app core.App) {
	for _, col := range []string{"journal", "works", "journey"} {
		col := col
		app.OnRecordValidate(col).BindFunc(func(e *core.RecordEvent) error {
			body := e.Record.GetString("body")
			rendered, headings, err := RenderMarkdown(body)
			if err != nil {
				return err
			}
			e.Record.Set("body_html", rendered)
			if col != "journey" {
				rawJSON, err := json.Marshal(headings)
				if err != nil {
					return err
				}
				e.Record.Set("headings", string(rawJSON))
			}
			return e.Next()
		})
	}
}
