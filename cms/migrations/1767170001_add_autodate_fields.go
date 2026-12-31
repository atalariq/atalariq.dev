package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

var allCollections = []string{
	"story_chapters",
	"works",
	"journey",
	"journal",
	"albums",
	"photos",
	"media",
	"now_status",
	"books",
	"games",
}

func init() {
	m.Register(func(app core.App) error {
		for _, name := range allCollections {
			col, err := app.FindCollectionByNameOrId(name)
			if err != nil || col == nil {
				continue
			}
			changed := false
			if col.Fields.GetByName("created") == nil {
				col.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
				changed = true
			}
			if col.Fields.GetByName("updated") == nil {
				col.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})
				changed = true
			}
			if changed {
				if err := app.Save(col); err != nil {
					return err
				}
			}
		}
		return nil
	}, func(app core.App) error {
		return nil
	})
}
