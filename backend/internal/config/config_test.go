package config

import (
	"log/slog"
	"slices"
	"testing"
)

func TestLoad(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name    string
		env     map[string]string
		want    Config
		wantErr bool
	}{
		{
			name: "defaults when env is empty",
			env:  map[string]string{},
			want: Config{
				Port:               8080,
				CORSAllowedOrigins: []string{"http://localhost:5173"},
				LogLevel:           slog.LevelInfo,
			},
		},
		{
			name: "custom valid values",
			env: map[string]string{
				"PORT":                 "9090",
				"CORS_ALLOWED_ORIGINS": "http://localhost:3000, https://app.example.com",
				"LOG_LEVEL":            "debug",
			},
			want: Config{
				Port:               9090,
				CORSAllowedOrigins: []string{"http://localhost:3000", "https://app.example.com"},
				LogLevel:           slog.LevelDebug,
			},
		},
		{
			name:    "invalid port non-numeric",
			env:     map[string]string{"PORT": "abc"},
			wantErr: true,
		},
		{
			name:    "invalid port out of range",
			env:     map[string]string{"PORT": "70000"},
			wantErr: true,
		},
		{
			name:    "invalid log level",
			env:     map[string]string{"LOG_LEVEL": "verbose"},
			wantErr: true,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			got, err := Load(func(k string) string { return tc.env[k] })
			if tc.wantErr {
				if err == nil {
					t.Fatalf("expected error, got nil (config=%+v)", got)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}
			if got.Port != tc.want.Port {
				t.Errorf("Port = %d, want %d", got.Port, tc.want.Port)
			}
			if !slices.Equal(got.CORSAllowedOrigins, tc.want.CORSAllowedOrigins) {
				t.Errorf("CORSAllowedOrigins = %v, want %v", got.CORSAllowedOrigins, tc.want.CORSAllowedOrigins)
			}
			if got.LogLevel != tc.want.LogLevel {
				t.Errorf("LogLevel = %v, want %v", got.LogLevel, tc.want.LogLevel)
			}
		})
	}
}
