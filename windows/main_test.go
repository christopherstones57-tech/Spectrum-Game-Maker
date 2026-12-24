package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

// The app's own files, as a zip of the Windows build unpacks them: the page
// it opens on, a script, the stylesheet and the icons.
func app(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	write(t, filepath.Join(root, "index.html"), "<!doctype html><title>Spectrum Game Maker</title>")
	write(t, filepath.Join(root, "js", "main.js"), "export const app = 1;\n")
	write(t, filepath.Join(root, "js", "engine.js"), "const engine = true;\n")
	write(t, filepath.Join(root, "css", "app.css"), "body { background: #000; }\n")
	return root
}

func write(t *testing.T, name, body string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(name), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(name, []byte(body), 0o644); err != nil {
		t.Fatal(err)
	}
}

func read(t *testing.T, h http.Handler, target string) *httptest.ResponseRecorder {
	t.Helper()
	res := httptest.NewRecorder()
	h.ServeHTTP(res, httptest.NewRequest(http.MethodGet, target, nil))
	return res
}

func TestTheAppIsServedFromItsOwnFolder(t *testing.T) {
	h := handler(app(t))
	for _, want := range []struct {
		target, kind, body string
	}{
		{"/", "text/html; charset=utf-8", "<!doctype html><title>Spectrum Game Maker</title>"},
		{"/index.html", "text/html; charset=utf-8", "<!doctype html><title>Spectrum Game Maker</title>"},
		{"/js/main.js?v=102", "text/javascript; charset=utf-8", "export const app = 1;\n"},
		{"/js/engine.js?v=8", "text/javascript; charset=utf-8", "const engine = true;\n"},
		{"/css/app.css?v=20", "text/css; charset=utf-8", "body { background: #000; }\n"},
	} {
		res := read(t, h, want.target)
		if res.Code != http.StatusOK {
			t.Errorf("%s is %d, not 200", want.target, res.Code)
			continue
		}
		if got := res.Header().Get("Content-Type"); got != want.kind {
			t.Errorf("%s is served as %q, not %q", want.target, got, want.kind)
		}
		if got := res.Body.String(); got != want.body {
			t.Errorf("%s is %q, not %q", want.target, got, want.body)
		}
	}
}

func TestWhatIsNotThereIsNotFound(t *testing.T) {
	h := handler(app(t))
	for _, target := range []string{"/js/missing.js", "/js/", "/js/engine.js/"} {
		if res := read(t, h, target); res.Code != http.StatusNotFound {
			t.Errorf("%s is %d, not 404", target, res.Code)
		}
	}
}

func TestNothingOutsideTheFolderIsServed(t *testing.T) {
	root := app(t)
	write(t, filepath.Join(filepath.Dir(root), "secret.txt"), "not the app's")
	h := handler(root)
	for _, target := range []string{"/../secret.txt", "/..%5csecret.txt", "/%2e%2e/secret.txt"} {
		if res := read(t, h, target); res.Code == http.StatusOK {
			t.Errorf("%s was served: %q", target, res.Body.String())
		}
	}
}

func TestAWindowAlreadyOpenAnswers(t *testing.T) {
	srv := httptest.NewServer(handler(app(t)))
	defer srv.Close()
	if !ours(srv.URL) {
		t.Fatalf("%s did not give the app's own reply", srv.URL)
	}
}
