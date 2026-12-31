package main

import (
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"fmt"
	"net/http"
	"regexp"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

//go:embed studio.html
var studioHTML []byte

var (
	inlineScriptRe = regexp.MustCompile(`(?is)<script\b[^>]*>([\s\S]*?)</script>`)
	studioCSP      = buildStudioCSP(string(studioHTML))
)

func buildStudioCSP(html string) string {
	scriptSrc := "'self'"
	for _, m := range inlineScriptRe.FindAllStringSubmatch(html, -1) {
		if len(m) > 1 && len(m[1]) > 0 {
			sum := sha256.Sum256([]byte(m[1]))
			scriptSrc += fmt.Sprintf(" 'sha256-%s'", base64.StdEncoding.EncodeToString(sum[:]))
		}
	}
	return "default-src 'self'; " +
		"script-src " + scriptSrc + "; " +
		"style-src 'self' 'unsafe-inline'; " +
		"img-src 'self' data: https://assets.atalariq.dev; " +
		"connect-src 'self'; " +
		"object-src 'none'; " +
		"base-uri 'none'; " +
		"form-action 'self'; " +
		"frame-ancestors 'none'"
}

func registerStudioRoutes(app core.App) {
	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		// Redirect bare https://cms.atalariq.dev/ straight to the Bearblog/Mataroa writer studio.
		se.Router.GET("/", func(e *core.RequestEvent) error {
			return e.Redirect(http.StatusFound, "/write")
		})

		se.Router.GET("/write", func(e *core.RequestEvent) error {
			e.Response.Header().Set("Cache-Control", "no-store")
			e.Response.Header().Set("Content-Security-Policy", studioCSP)
			e.Response.Header().Set("X-Content-Type-Options", "nosniff")
			e.Response.Header().Set("X-Frame-Options", "DENY")
			e.Response.Header().Set("Referrer-Policy", "same-origin")
			return e.HTML(http.StatusOK, string(studioHTML))
		})

		// Authenticated server-side Markdown preview using the exact same Goldmark +
		// Bluemonday pipeline that compiles journal/works posts on save.
		se.Router.POST("/api/studio/preview", func(e *core.RequestEvent) error {
			var payload struct {
				Markdown string `json:"markdown"`
			}
			if err := e.BindBody(&payload); err != nil {
				return e.BadRequestError("invalid json payload", err)
			}
			htmlOut, headings, err := RenderMarkdown(payload.Markdown)
			if err != nil {
				return e.InternalServerError("failed to render markdown", err)
			}
			return e.JSON(http.StatusOK, map[string]any{
				"html":     htmlOut,
				"headings": headings,
			})
		}).Bind(apis.RequireSuperuserAuth())

		return se.Next()
	})
}
