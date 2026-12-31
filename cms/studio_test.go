package main

import (
	"net/http"
	"strings"
	"testing"

	_ "github.com/atalariq/atalariq.dev/cms/migrations"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
)

func TestStudioRoutes(t *testing.T) {
	setup := func(t testing.TB) *tests.TestApp {
		app, err := tests.NewTestApp(t.TempDir())
		if err != nil {
			t.Fatalf("NewTestApp: %v", err)
		}
		registerStudioRoutes(app)
		if err := app.RunAppMigrations(); err != nil {
			t.Fatalf("RunAppMigrations: %v", err)
		}
		return app
	}

	makeSuperuserToken := func(t testing.TB, app *tests.TestApp) string {
		col, err := app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
		if err != nil {
			t.Fatalf("find superusers: %v", err)
		}
		rec := core.NewRecord(col)
		rec.Set("email", "admin@example.com")
		rec.Set("password", "TestPass123456")
		if err := app.Save(rec); err != nil {
			t.Fatalf("save superuser: %v", err)
		}
		tok, err := rec.NewAuthToken()
		if err != nil {
			t.Fatalf("new auth token: %v", err)
		}
		return tok
	}

	scenarios := []tests.ApiScenario{
		{
			Name:           "root redirects to /write",
			Method:         http.MethodGet,
			URL:            "/",
			ExpectedStatus: http.StatusFound,
			TestAppFactory: setup,
			AfterTestFunc: func(t testing.TB, _ *tests.TestApp, res *http.Response) {
				if loc := res.Header.Get("Location"); loc != "/write" {
					t.Fatalf("expected Location /write, got %q", loc)
				}
			},
		},
		{
			Name:            "GET /write serves Bearblog/Mataroa studio",
			Method:          http.MethodGet,
			URL:             "/write",
			ExpectedStatus:  http.StatusOK,
			ExpectedContent: []string{"atalariq.dev/write", "Quicknote"},
			TestAppFactory:  setup,
			AfterTestFunc: func(t testing.TB, _ *tests.TestApp, res *http.Response) {
				csp := res.Header.Get("Content-Security-Policy")
				if !strings.Contains(csp, "script-src 'self' 'sha256-") || !strings.Contains(csp, "frame-ancestors 'none'") {
					t.Fatalf("unexpected studio CSP: %q", csp)
				}
			},
		},
		{
			Name:            "POST /api/studio/preview requires superuser auth",
			Method:          http.MethodPost,
			URL:             "/api/studio/preview",
			Body:            strings.NewReader(`{"markdown":"# Hi"}`),
			ExpectedStatus:  http.StatusUnauthorized,
			ExpectedContent: []string{`"status":401`},
			TestAppFactory:  setup,
		},
	}

	for _, s := range scenarios {
		s.Test(t)
	}

	// Run authenticated preview scenario with a fresh superuser token.
	app := setup(t)
	tok := makeSuperuserToken(t, app)
	authScenario := tests.ApiScenario{
		Name:               "POST /api/studio/preview renders sanitized markdown for superuser",
		Method:             http.MethodPost,
		URL:                "/api/studio/preview",
		Headers:            map[string]string{"Authorization": "Bearer " + tok},
		Body:               strings.NewReader(`{"markdown":"## Hello\n\n<script>alert(1)</script>\n\n| A |\n| - |\n| 1 |"}`),
		ExpectedStatus:     http.StatusOK,
		ExpectedContent:    []string{`"html":`, `Hello`, `wide`},
		NotExpectedContent: []string{`<script`},
		TestAppFactory:     func(testing.TB) *tests.TestApp { return app },
	}
	authScenario.Test(t)
}
