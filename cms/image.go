package main

import (
	"bytes"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

const (
	maxFullWidth  = 2048
	maxThumbWidth = 640
	webpQuality   = 82
)

type ProcessedImage struct {
	Full      []byte
	Thumb     []byte
	FullName  string
	ThumbName string
	Width     int
	Height    int
}

type imageFieldSpec struct {
	collection  string
	sourceField string
	thumbField  string
	storeDims   bool
}

var imageSpecs = []imageFieldSpec{
	{collection: "photos", sourceField: "image", thumbField: "thumb", storeDims: true},
	{collection: "media", sourceField: "image", thumbField: "thumb", storeDims: false},
	{collection: "journey", sourceField: "cover", thumbField: "cover_thumb", storeDims: false},
	{collection: "books", sourceField: "cover_file", thumbField: "cover_thumb", storeDims: false},
	{collection: "games", sourceField: "cover_file", thumbField: "cover_thumb", storeDims: false},
}

func registerImageHooks(app core.App) {
	for _, spec := range imageSpecs {
		spec := spec
		app.OnRecordValidate(spec.collection).BindFunc(func(e *core.RecordEvent) error {
			files := e.Record.GetUnsavedFiles(spec.sourceField)
			if len(files) == 0 {
				return e.Next()
			}
			// Single-file fields: process the uploaded file and derive thumb + dims.
			f := files[0]
			rc, err := f.Reader.Open()
			if err != nil {
				return fmt.Errorf("open upload %s: %w", f.OriginalName, err)
			}
			raw, readErr := io.ReadAll(rc)
			_ = rc.Close()
			if readErr != nil {
				return fmt.Errorf("read upload %s: %w", f.OriginalName, readErr)
			}

			out, err := ProcessImage(raw, f.OriginalName)
			if err != nil {
				return fmt.Errorf("process image %s: %w", f.OriginalName, err)
			}

			fullFile, err := filesystem.NewFileFromBytes(out.Full, out.FullName)
			if err != nil {
				return err
			}
			thumbFile, err := filesystem.NewFileFromBytes(out.Thumb, out.ThumbName)
			if err != nil {
				return err
			}

			e.Record.Set(spec.sourceField, fullFile)
			if spec.thumbField != "" {
				e.Record.Set(spec.thumbField, thumbFile)
			}
			if spec.storeDims {
				e.Record.Set("width", out.Width)
				e.Record.Set("height", out.Height)
			}
			return e.Next()
		})
	}
}

// ProcessImage decodes JPEG/PNG/WebP/HEIC, applies EXIF orientation, strips 100%
// of EXIF/GPS/XMP/IPTC metadata, and encodes responsive WebP variants (full <= 2048w,
// thumb <= 640w). Uses Nix-pinned `vips` primarily, with `magick` fallback for local dev.
func ProcessImage(raw []byte, origName string) (*ProcessedImage, error) {
	if len(raw) == 0 {
		return nil, errors.New("empty image payload")
	}

	tmpDir, err := os.MkdirTemp("", "atalariq-img-*")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(tmpDir)

	ext := strings.ToLower(filepath.Ext(origName))
	if ext == "" || len(ext) > 6 {
		ext = ".img"
	}
	inPath := filepath.Join(tmpDir, "in"+ext)
	if err := os.WriteFile(inPath, raw, 0o600); err != nil {
		return nil, err
	}

	fullPath := filepath.Join(tmpDir, "full.webp")
	thumbPath := filepath.Join(tmpDir, "thumb.webp")

	vipsBin := os.Getenv("VIPS_BIN")
	if vipsBin == "" {
		vipsBin, _ = exec.LookPath("vips")
	}

	if vipsBin != "" {
		if err := runVips(vipsBin, inPath, fullPath, maxFullWidth); err != nil {
			return nil, err
		}
		if err := runVips(vipsBin, inPath, thumbPath, maxThumbWidth); err != nil {
			return nil, err
		}
	} else if magickBin, err := exec.LookPath("magick"); err == nil {
		if err := runMagick(magickBin, inPath, fullPath, maxFullWidth); err != nil {
			return nil, err
		}
		if err := runMagick(magickBin, inPath, thumbPath, maxThumbWidth); err != nil {
			return nil, err
		}
	} else {
		return nil, errors.New("neither `vips` nor `magick` found in PATH")
	}

	fullBytes, err := os.ReadFile(fullPath)
	if err != nil {
		return nil, err
	}
	thumbBytes, err := os.ReadFile(thumbPath)
	if err != nil {
		return nil, err
	}

	w, h, err := webpDimensions(fullBytes)
	if err != nil {
		return nil, fmt.Errorf("read webp dimensions: %w", err)
	}

	base := strings.TrimSuffix(filepath.Base(origName), filepath.Ext(origName))
	if base == "" {
		base = "photo"
	}
	return &ProcessedImage{
		Full:      fullBytes,
		Thumb:     thumbBytes,
		FullName:  base + ".webp",
		ThumbName: base + "-thumb.webp",
		Width:     w,
		Height:    h,
	}, nil
}

func runVips(vipsBin, inPath, outPath string, maxWidth int) error {
	// `vips thumbnail` auto-orients, avoids upscaling with --size down, and
	// `[Q=82,strip]` strips ALL EXIF/GPS/XMP/IPTC/ICC metadata.
	target := fmt.Sprintf("%s[Q=%d,strip]", outPath, webpQuality)
	cmd := exec.Command(vipsBin, "thumbnail", inPath, target, strconv.Itoa(maxWidth), "--height", "10000", "--size", "down")
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("vips thumbnail failed: %w: %s", err, strings.TrimSpace(stderr.String()))
	}
	return nil
}

func runMagick(magickBin, inPath, outPath string, maxWidth int) error {
	cmd := exec.Command(
		magickBin,
		inPath,
		"-auto-orient",
		"-strip",
		"-resize", fmt.Sprintf("%dx>", maxWidth),
		"-quality", strconv.Itoa(webpQuality),
		"webp:"+outPath,
	)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("magick failed: %w: %s", err, strings.TrimSpace(stderr.String()))
	}
	return nil
}

// webpDimensions parses width & height from RIFF/WEBP (VP8, VP8L, or VP8X) without
// external dependencies.
func webpDimensions(b []byte) (int, int, error) {
	if len(b) < 30 || string(b[0:4]) != "RIFF" || string(b[8:12]) != "WEBP" {
		return 0, 0, errors.New("not a valid RIFF/WEBP file")
	}
	chunk := string(b[12:16])
	switch chunk {
	case "VP8X":
		w := 1 + int(b[24]) | (int(b[25]) << 8) | (int(b[26]) << 16)
		h := 1 + int(b[27]) | (int(b[28]) << 8) | (int(b[29]) << 16)
		return w, h, nil
	case "VP8 ":
		// Keyframe header starts at offset 20 (chunk header 12..19, frame tag 20..22, sync 23..25)
		w := int(binary.LittleEndian.Uint16(b[26:28]) & 0x3fff)
		h := int(binary.LittleEndian.Uint16(b[28:30]) & 0x3fff)
		return w, h, nil
	case "VP8L":
		bits := binary.LittleEndian.Uint32(b[21:25])
		w := int(bits&0x3fff) + 1
		h := int((bits>>14)&0x3fff) + 1
		return w, h, nil
	default:
		return 0, 0, fmt.Errorf("unsupported WEBP chunk: %q", chunk)
	}
}
