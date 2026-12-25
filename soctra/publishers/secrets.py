from __future__ import annotations

import os
from typing import Mapping

from soctra.models import ConfigError

SERVICE_NAME = "soctra-publishers"


def redact_secret(value: str | None) -> str:
    """Mask a secret token for safe logging and error messages."""
    if not value:
        return "<unset>"
    text = str(value)
    if len(text) <= 8:
        return "***"
    return f"{text[:3]}...{text[-3:]}"


class SecretStore:
    """Resolves publishing secrets from OS Keyring (if installed) with env-var fallback.

    Secrets are NEVER stored in soctra.toml. Environment variables follow:
    ``SOCTRA_<PLATFORM>_<KEY>`` (e.g. ``SOCTRA_TIKTOK_ACCESS_TOKEN``).
    """

    def __init__(
        self,
        *,
        service_name: str = SERVICE_NAME,
        environ: Mapping[str, str] | None = None,
        use_keyring: bool = True,
    ) -> None:
        self.service_name = service_name
        self._environ = environ if environ is not None else os.environ
        self._use_keyring = use_keyring

    @staticmethod
    def env_var_name(platform: str, key: str) -> str:
        clean_platform = platform.strip().upper().replace("-", "_")
        clean_key = key.strip().upper().replace("-", "_")
        return f"SOCTRA_{clean_platform}_{clean_key}"

    @staticmethod
    def keyring_username(platform: str, key: str) -> str:
        return f"{platform.strip().lower()}:{key.strip().lower()}"

    def get(self, platform: str, key: str) -> str | None:
        """Look up a secret: environment variable first (explicit override), then OS keyring."""
        env_name = self.env_var_name(platform, key)
        env_val = self._environ.get(env_name)
        if env_val is not None and env_val.strip():
            return env_val.strip()

        if self._use_keyring:
            try:
                import keyring  # type: ignore[import-not-found]

                val = keyring.get_password(self.service_name, self.keyring_username(platform, key))
                if val is not None and str(val).strip():
                    return str(val).strip()
            except Exception:
                # Keyring not installed or backend unavailable in headless/CI environments.
                return None
        return None

    def require(self, platform: str, key: str) -> str:
        """Return a required secret or raise a plain-language ConfigError."""
        value = self.get(platform, key)
        if not value:
            env_name = self.env_var_name(platform, key)
            raise ConfigError(
                f"Missing required secret for {platform}: set environment variable {env_name} "
                f"or store '{self.keyring_username(platform, key)}' in OS Keyring service '{self.service_name}'."
            )
        return value

    def set(self, platform: str, key: str, value: str) -> None:
        """Persist a secret in the OS Keyring (Windows Credential Manager / macOS Keychain)."""
        if not value or not value.strip():
            raise ConfigError("Cannot store an empty secret.")
        try:
            import keyring  # type: ignore[import-not-found]
        except ImportError as exc:
            raise ConfigError(
                "Optional dependency 'keyring' is not installed. "
                "Install it with `pip install soctra[publish]` or use environment variables."
            ) from exc
        keyring.set_password(self.service_name, self.keyring_username(platform, key), value.strip())
