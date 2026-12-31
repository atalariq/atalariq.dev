package main

import (
	"log"
	"os"

	_ "github.com/atalariq/atalariq.dev/cms/migrations"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/plugins/migratecmd"
)

func main() {
	app := pocketbase.New()

	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		Automigrate: os.Getenv("PB_AUTOMIGRATE") == "1",
	})

	registerImageHooks(app)
	registerMarkdownHooks(app)
	registerStudioRoutes(app)

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}
