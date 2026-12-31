package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

var imageMimeTypes = []string{
	"image/jpeg",
	"image/png",
	"image/webp",
	"image/heic",
	"image/heif",
}

func init() {
	m.Register(func(app core.App) error {
		publicPublished := types.Pointer("published = true")
		publicAll := types.Pointer("")

		ensure := func(name string, configure func(c *core.Collection)) (*core.Collection, error) {
			if existing, err := app.FindCollectionByNameOrId(name); err == nil && existing != nil {
				return existing, nil
			}
			c := core.NewBaseCollection(name)
			configure(c)
			if err := app.Save(c); err != nil {
				return nil, err
			}
			return c, nil
		}

		// 1. story_chapters
		if _, err := ensure("story_chapters", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.NumberField{Name: "order", Required: true},
				&core.SelectField{Name: "era", Required: true, MaxSelect: 1, Values: []string{"TK", "SD", "SMP", "SMA", "Kuliah"}},
				&core.TextField{Name: "title", Required: true},
				&core.TextField{Name: "body", Required: true, Max: 20000},
				&core.NumberField{Name: "windows_share"},
				&core.BoolField{Name: "published"},
			)
		}); err != nil {
			return err
		}

		// 2. works
		worksCol, err := ensure("works", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.TextField{Name: "slug", Required: true},
				&core.TextField{Name: "name", Required: true},
				&core.NumberField{Name: "order", Required: true},
				&core.NumberField{Name: "year", Required: true},
				&core.SelectField{Name: "tone", Required: true, MaxSelect: 1, Values: []string{"warning", "accent", "error", "success", "info", "text"}},
				&core.TextField{Name: "summary", Required: true},
				&core.JSONField{Name: "stack"},
				&core.TextField{Name: "since"},
				&core.JSONField{Name: "numbers"},
				&core.JSONField{Name: "links"},
				&core.TextField{Name: "body", Max: 1000000},
				&core.TextField{Name: "body_html", Max: 1000000},
				&core.JSONField{Name: "headings"},
				&core.BoolField{Name: "published"},
				&core.TextField{Name: "content_hash"},
			)
			c.AddIndex("idx_works_slug", true, "slug", "")
		})
		if err != nil {
			return err
		}

		// 3. journey
		journeyCol, err := ensure("journey", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.TextField{Name: "slug", Required: true},
				&core.NumberField{Name: "order", Required: true},
				&core.TextField{Name: "place", Required: true},
				&core.TextField{Name: "when"},
				&core.TextField{Name: "what", Required: true},
				&core.TextField{Name: "role", Required: true},
				&core.JSONField{Name: "links"},
				&core.TextField{Name: "body", Max: 1000000},
				&core.TextField{Name: "body_html", Max: 1000000},
				&core.FileField{Name: "cover", MaxSelect: 1, MaxSize: 25 << 20, MimeTypes: imageMimeTypes},
				&core.FileField{Name: "cover_thumb", MaxSelect: 1, MaxSize: 5 << 20, MimeTypes: imageMimeTypes},
				&core.TextField{Name: "alt"},
				&core.BoolField{Name: "published"},
				&core.TextField{Name: "content_hash"},
			)
			c.AddIndex("idx_journey_slug", true, "slug", "")
		})
		if err != nil {
			return err
		}

		// 4. journal
		if _, err := ensure("journal", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.TextField{Name: "slug", Required: true},
				&core.TextField{Name: "title", Required: true},
				&core.TextField{Name: "summary", Required: true},
				&core.DateField{Name: "date", Required: true},
				&core.DateField{Name: "updated_at"},
				&core.SelectField{Name: "kind", Required: true, MaxSelect: 1, Values: []string{"essay", "rant", "note", "research", "log", "diary"}},
				&core.SelectField{Name: "lang", Required: true, MaxSelect: 1, Values: []string{"id", "en"}},
				&core.JSONField{Name: "tags"},
				&core.JSONField{Name: "also"},
				&core.TextField{Name: "body", Max: 1000000},
				&core.TextField{Name: "body_html", Max: 1000000},
				&core.JSONField{Name: "headings"},
				&core.BoolField{Name: "published"},
				&core.TextField{Name: "content_hash"},
			)
			c.AddIndex("idx_journal_slug", true, "slug", "")
		}); err != nil {
			return err
		}

		// 5. albums
		albumsCol, err := ensure("albums", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.TextField{Name: "slug", Required: true},
				&core.TextField{Name: "title", Required: true},
				&core.SelectField{Name: "space", Required: true, MaxSelect: 1, Values: []string{"frames", "works", "cinema", "sound", "library", "gaming", "trails", "cafes"}},
				&core.DateField{Name: "date"},
				&core.TextField{Name: "location_label"},
				&core.TextField{Name: "caption"},
				&core.TextField{Name: "url"},
				&core.RelationField{Name: "work_id", CollectionId: worksCol.Id, MaxSelect: 1},
				&core.RelationField{Name: "journey_id", CollectionId: journeyCol.Id, MaxSelect: 1},
				&core.NumberField{Name: "order"},
				&core.BoolField{Name: "published"},
			)
			c.AddIndex("idx_albums_slug", true, "slug", "")
		})
		if err != nil {
			return err
		}

		// 6. photos
		if _, err := ensure("photos", func(c *core.Collection) {
			rule := types.Pointer("album_id.published = true")
			c.ListRule = rule
			c.ViewRule = rule
			c.Fields.Add(
				&core.RelationField{Name: "album_id", CollectionId: albumsCol.Id, Required: true, MaxSelect: 1, CascadeDelete: true},
				&core.FileField{Name: "image", Required: true, MaxSelect: 1, MaxSize: 25 << 20, MimeTypes: imageMimeTypes},
				&core.FileField{Name: "thumb", MaxSelect: 1, MaxSize: 5 << 20, MimeTypes: imageMimeTypes},
				&core.TextField{Name: "alt"},
				&core.TextField{Name: "caption"},
				&core.NumberField{Name: "width"},
				&core.NumberField{Name: "height"},
				&core.NumberField{Name: "order"},
			)
		}); err != nil {
			return err
		}

		// 7. media (inline Markdown images)
		if _, err := ensure("media", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.TextField{Name: "slug", Required: true},
				&core.FileField{Name: "image", Required: true, MaxSelect: 1, MaxSize: 25 << 20, MimeTypes: imageMimeTypes},
				&core.FileField{Name: "thumb", MaxSelect: 1, MaxSize: 5 << 20, MimeTypes: imageMimeTypes},
				&core.TextField{Name: "alt"},
				&core.BoolField{Name: "published"},
			)
			c.AddIndex("idx_media_slug", true, "slug", "")
		}); err != nil {
			return err
		}

		// 8. now_status
		if _, err := ensure("now_status", func(c *core.Collection) {
			c.ListRule = publicAll
			c.ViewRule = publicAll
			c.Fields.Add(
				&core.TextField{Name: "headline", Required: true},
				&core.JSONField{Name: "focus_items"},
				&core.TextField{Name: "location"},
				&core.TextField{Name: "availability"},
				&core.DateField{Name: "updated_at"},
			)
		}); err != nil {
			return err
		}

		// 9. books
		if _, err := ensure("books", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.TextField{Name: "title", Required: true},
				&core.TextField{Name: "author", Required: true},
				&core.SelectField{Name: "status", Required: true, MaxSelect: 1, Values: []string{"reading", "finished", "queued"}},
				&core.NumberField{Name: "rating"},
				&core.TextField{Name: "note"},
				&core.FileField{Name: "cover_file", MaxSelect: 1, MaxSize: 25 << 20, MimeTypes: imageMimeTypes},
				&core.FileField{Name: "cover_thumb", MaxSelect: 1, MaxSize: 5 << 20, MimeTypes: imageMimeTypes},
				&core.URLField{Name: "cover_url"},
				&core.URLField{Name: "url"},
				&core.NumberField{Name: "order"},
				&core.BoolField{Name: "published"},
			)
		}); err != nil {
			return err
		}

		// 10. games
		if _, err := ensure("games", func(c *core.Collection) {
			c.ListRule = publicPublished
			c.ViewRule = publicPublished
			c.Fields.Add(
				&core.TextField{Name: "title", Required: true},
				&core.TextField{Name: "platform", Required: true},
				&core.SelectField{Name: "status", Required: true, MaxSelect: 1, Values: []string{"playing", "finished", "replaying"}},
				&core.TextField{Name: "note"},
				&core.FileField{Name: "cover_file", MaxSelect: 1, MaxSize: 25 << 20, MimeTypes: imageMimeTypes},
				&core.FileField{Name: "cover_thumb", MaxSelect: 1, MaxSize: 5 << 20, MimeTypes: imageMimeTypes},
				&core.URLField{Name: "cover_url"},
				&core.URLField{Name: "url"},
				&core.NumberField{Name: "order"},
				&core.BoolField{Name: "published"},
			)
		}); err != nil {
			return err
		}

		return nil
	}, func(app core.App) error {
		for _, name := range []string{"photos", "albums", "media", "journal", "journey", "works", "story_chapters", "now_status", "books", "games"} {
			if col, err := app.FindCollectionByNameOrId(name); err == nil && col != nil {
				_ = app.Delete(col)
			}
		}
		return nil
	})
}
