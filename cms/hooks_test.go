package main

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	_ "github.com/atalariq/atalariq.dev/cms/migrations"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tests"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

func TestMigrationsAndRecordHooks(t *testing.T) {
	app, err := tests.NewTestApp(t.TempDir())
	if err != nil {
		t.Fatalf("NewTestApp: %v", err)
	}
	defer app.Cleanup()

	registerImageHooks(app)
	registerMarkdownHooks(app)

	if err := app.RunAppMigrations(); err != nil {
		t.Fatalf("RunAppMigrations: %v", err)
	}

	// Verify default users collection is locked to superusers-only.
	if usersCol, err := app.FindCollectionByNameOrId("users"); err == nil && usersCol != nil {
		if usersCol.ListRule != nil || usersCol.CreateRule != nil || usersCol.ViewRule != nil {
			t.Fatalf("expected users collection rules to be nil (superusers-only), got list=%v create=%v view=%v",
				usersCol.ListRule, usersCol.CreateRule, usersCol.ViewRule)
		}
	}

	// Verify journal hook renders sanitized HTML + headings on save.
	journalCol, err := app.FindCollectionByNameOrId("journal")
	if err != nil {
		t.Fatalf("find journal: %v", err)
	}
	post := core.NewRecord(journalCol)
	post.Set("slug", "hello-modular")
	post.Set("title", "Hello Modular")
	post.Set("summary", "A test entry.")
	post.Set("date", "2026-12-31 00:00:00.000Z")
	post.Set("kind", "note")
	post.Set("lang", "en")
	post.Set("published", true)
	post.Set("body", "## First Heading\n\n<script>bad()</script>\n\n| A | B |\n| - | - |\n| 1 | 2 |\n")
	if err := app.Save(post); err != nil {
		t.Fatalf("save journal: %v", err)
	}
	gotHTML := post.GetString("body_html")
	if strings.Contains(gotHTML, "<script") {
		t.Fatalf("XSS leaked into body_html: %s", gotHTML)
	}
	if !strings.Contains(gotHTML, `<div class="wide" role="group" tabindex="0" aria-label="Table"><table>`) {
		t.Fatalf("table wrapper missing in body_html: %s", gotHTML)
	}
	var headings []Heading
	if err := json.Unmarshal([]byte(post.GetString("headings")), &headings); err != nil || len(headings) != 1 {
		t.Fatalf("expected 1 heading, got err=%v headings=%+v", err, headings)
	}

	// Verify album + photo upload strips EXIF, generates thumb, and records dimensions.
	albumsCol, err := app.FindCollectionByNameOrId("albums")
	if err != nil {
		t.Fatalf("find albums: %v", err)
	}
	album := core.NewRecord(albumsCol)
	album.Set("slug", "merbabu-2026")
	album.Set("title", "Merbabu")
	album.Set("space", "trails")
	album.Set("published", true)
	if err := app.Save(album); err != nil {
		t.Fatalf("save album: %v", err)
	}

	photosCol, err := app.FindCollectionByNameOrId("photos")
	if err != nil {
		t.Fatalf("find photos: %v", err)
	}
	rawJPEG := makeJPEGWithEXIF(t, 1200, 800)
	upFile, err := filesystem.NewFileFromBytes(rawJPEG, "summit.jpg")
	if err != nil {
		t.Fatalf("NewFileFromBytes: %v", err)
	}
	photo := core.NewRecord(photosCol)
	photo.Set("album_id", album.Id)
	photo.Set("image", upFile)
	photo.Set("alt", "Sunrise on Merbabu")
	if err := app.Save(photo); err != nil {
		t.Fatalf("save photo: %v", err)
	}
	if !strings.HasSuffix(photo.GetString("image"), ".webp") {
		t.Fatalf("expected .webp image filename, got %q", photo.GetString("image"))
	}
	if !strings.HasSuffix(photo.GetString("thumb"), ".webp") {
		t.Fatalf("expected .webp thumb filename, got %q", photo.GetString("thumb"))
	}
	if photo.GetInt("width") != 1200 || photo.GetInt("height") != 800 {
		t.Fatalf("expected 1200x800 dims, got %dx%d", photo.GetInt("width"), photo.GetInt("height"))
	}

	// Verify persisted bytes on disk contain zero EXIF/GPS.
	fsys, err := app.NewFilesystem()
	if err != nil {
		t.Fatalf("NewFilesystem: %v", err)
	}
	defer fsys.Close()
	key := photo.BaseFilesPath() + "/" + photo.GetString("image")
	reader, err := fsys.GetReader(key)
	if err != nil {
		t.Fatalf("GetReader(%s): %v", key, err)
	}
	defer reader.Close()
	var persisted bytes.Buffer
	_, _ = persisted.ReadFrom(reader)
	if bytes.Contains(persisted.Bytes(), []byte("GPSLatitude")) || bytes.Contains(persisted.Bytes(), []byte("Exif")) {
		t.Fatal("persisted photo leaked EXIF/GPS bytes")
	}
}
