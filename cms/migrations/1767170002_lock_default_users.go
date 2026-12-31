package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Lock down PocketBase's default "users" auth collection so anonymous callers
// cannot list or self-register public accounts (this CMS is single-owner
// superuser-only).
func init() {
	m.Register(func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil || users == nil {
			return nil
		}
		users.ListRule = nil
		users.ViewRule = nil
		users.CreateRule = nil
		users.UpdateRule = nil
		users.DeleteRule = nil
		return app.Save(users)
	}, func(app core.App) error {
		return nil
	})
}
