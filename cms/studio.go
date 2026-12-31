package main

import (
	_ "embed"
	"net/http"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

//go:embed studio.html
var studioHTML []byte

func registerStudioRoutes(app core.App) {
	app.OnServe().BindFunc(func(se *core.ServeEvent) error {
		// Redirect bare https://cms.atalariq.dev/ straight to the Bearblog/Mataroa writer studio.
		se.Router.GET("/", func(e *core.RequestEvent) error {
			return e.Redirect(http.StatusFound, "/write")
		})

		se.Router.GET("/write", func(e *core.RequestEvent) error {
			e.Response.Header().Set("Cache-Control", "no-store")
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
