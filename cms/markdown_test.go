package main

import (
	"strings"
	"testing"
)

func TestRenderMarkdownSanitizesWrapsTablesAndExtractsHeadings(t *testing.T) {
	src := `# Main Title

## Architecture & Decisions

Some text with <script>alert("xss")</script> and <img src="x" onerror="alert(1)">.

| Tool | Role |
| --- | --- |
| PocketBase | CMS |
| Cloudflare R2 | Assets |

### Code Sample

` + "```go\npackage main\nfunc main() {}\n```" + `
`
	html, headings, err := RenderMarkdown(src)
	if err != nil {
		t.Fatalf("RenderMarkdown failed: %v", err)
	}

	if strings.Contains(html, "<script") || strings.Contains(html, "onerror") {
		t.Fatalf("rendered HTML leaked unsafe markup:\n%s", html)
	}
	if !strings.Contains(html, `<div class="wide" role="group" tabindex="0" aria-label="Table"><table>`) {
		t.Fatalf("expected .wide table wrapper, got:\n%s", html)
	}
	if !strings.Contains(html, `class="hl-`) {
		t.Fatalf("expected Chroma hl- classes on highlighted code, got:\n%s", html)
	}
	if len(headings) != 3 {
		t.Fatalf("expected 3 headings, got %d: %+v", len(headings), headings)
	}
	if headings[1].Depth != 2 || headings[1].Text != "Architecture & Decisions" || headings[1].Slug == "" {
		t.Fatalf("unexpected second heading: %+v", headings[1])
	}
	if !strings.Contains(html, `id="`+headings[1].Slug+`"`) {
		t.Fatalf("heading id %q missing from HTML", headings[1].Slug)
	}
}
