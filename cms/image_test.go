package main

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
	"image/jpeg"
	"testing"
)

// makeJPEGWithEXIF generates a valid JPEG and injects an APP1 segment containing
// EXIF/GPS markers to prove ProcessImage strips every byte of metadata.
func makeJPEGWithEXIF(t *testing.T, w, h int) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.SetRGBA(x, y, color.RGBA{R: uint8(x % 256), G: uint8(y % 256), B: 120, A: 255})
		}
	}
	var raw bytes.Buffer
	if err := jpeg.Encode(&raw, img, &jpeg.Options{Quality: 90}); err != nil {
		t.Fatalf("encode jpeg: %v", err)
	}
	b := raw.Bytes()
	// Insert APP1 segment right after SOI (FF D8).
	payload := []byte("Exif\x00\x00MM\x00*\x00\x00\x00\x08GPSLatitude-7.7707,110.3777-SECRET-CAMERA")
	var app1 bytes.Buffer
	app1.Write([]byte{0xFF, 0xE1})
	_ = binary.Write(&app1, binary.BigEndian, uint16(len(payload)+2))
	app1.Write(payload)

	var out bytes.Buffer
	out.Write(b[:2])
	out.Write(app1.Bytes())
	out.Write(b[2:])
	return out.Bytes()
}

func TestProcessImageStripsEXIFAndGeneratesWebPVariants(t *testing.T) {
	in := makeJPEGWithEXIF(t, 2600, 1300)
	if !bytes.Contains(in, []byte("Exif")) || !bytes.Contains(in, []byte("GPSLatitude")) {
		t.Fatal("fixture JPEG must contain EXIF/GPS markers before processing")
	}

	got, err := ProcessImage(in, "IMG_2026_merbabu.JPG")
	if err != nil {
		t.Fatalf("ProcessImage failed: %v", err)
	}

	if got.FullName != "IMG_2026_merbabu.webp" {
		t.Fatalf("unexpected full name: %q", got.FullName)
	}
	if got.ThumbName != "IMG_2026_merbabu-thumb.webp" {
		t.Fatalf("unexpected thumb name: %q", got.ThumbName)
	}
	if string(got.Full[0:4]) != "RIFF" || string(got.Full[8:12]) != "WEBP" {
		t.Fatal("full output is not a valid RIFF/WEBP")
	}
	if string(got.Thumb[0:4]) != "RIFF" || string(got.Thumb[8:12]) != "WEBP" {
		t.Fatal("thumb output is not a valid RIFF/WEBP")
	}

	for _, marker := range [][]byte{[]byte("Exif"), []byte("EXIF"), []byte("GPSLatitude"), []byte("SECRET-CAMERA")} {
		if bytes.Contains(got.Full, marker) {
			t.Fatalf("full WebP leaked metadata marker %q", marker)
		}
		if bytes.Contains(got.Thumb, marker) {
			t.Fatalf("thumb WebP leaked metadata marker %q", marker)
		}
	}

	if got.Width != 2048 || got.Height != 1024 {
		t.Fatalf("expected 2048x1024 full dimensions, got %dx%d", got.Width, got.Height)
	}
	tw, th, err := webpDimensions(got.Thumb)
	if err != nil {
		t.Fatalf("thumb dimensions: %v", err)
	}
	if tw != 640 || th != 320 {
		t.Fatalf("expected 640x320 thumb dimensions, got %dx%d", tw, th)
	}
}

func TestProcessImageDoesNotUpscaleSmallImage(t *testing.T) {
	in := makeJPEGWithEXIF(t, 400, 300)
	got, err := ProcessImage(in, "small.jpg")
	if err != nil {
		t.Fatalf("ProcessImage failed: %v", err)
	}
	if got.Width != 400 || got.Height != 300 {
		t.Fatalf("small image was upscaled: got %dx%d", got.Width, got.Height)
	}
}
