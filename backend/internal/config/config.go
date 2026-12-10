package config

import (
	"fmt"
	"log/slog"
	"strconv"
	"strings"
)

type Config struct {
	Port               int
	CORSAllowedOrigins []string
	LogLevel           slog.Level
}

// Load parses runtime configuration using the provided environment lookup.
func Load(getenv func(string) string) (Config, error) {
	cfg := Config{
		Port:               8080,
		CORSAllowedOrigins: []string{"http://localhost:5173"},
		LogLevel:           slog.LevelInfo,
	}

	if rawPort := strings.TrimSpace(getenv("PORT")); rawPort != "" {
		port, err := strconv.Atoi(rawPort)
		if err != nil || port < 1 || port > 65535 {
			return Config{}, fmt.Errorf("invalid PORT %q: must be an integer between 1 and 65535", rawPort)
		}
		cfg.Port = port
	}

	if rawOrigins := strings.TrimSpace(getenv("CORS_ALLOWED_ORIGINS")); rawOrigins != "" {
		parts := strings.Split(rawOrigins, ",")
		origins := make([]string, 0, len(parts))
		for _, p := range parts {
			if trimmed := strings.TrimSpace(p); trimmed != "" {
				origins = append(origins, trimmed)
			}
		}
		if len(origins) > 0 {
			cfg.CORSAllowedOrigins = origins
		}
	}

	if rawLevel := strings.TrimSpace(getenv("LOG_LEVEL")); rawLevel != "" {
		var lvl slog.Level
		if err := lvl.UnmarshalText([]byte(strings.ToUpper(rawLevel))); err != nil {
			return Config{}, fmt.Errorf("invalid LOG_LEVEL %q: %w", rawLevel, err)
		}
		cfg.LogLevel = lvl
	}

	return cfg, nil
}
