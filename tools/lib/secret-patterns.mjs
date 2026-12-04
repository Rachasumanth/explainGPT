// Shapes of the provider keys we use. Add a line when a new provider is added.
export const SECRET_PATTERNS = [
  /gsk_[A-Za-z0-9]{20,}/,
  /nvapi-[A-Za-z0-9_-]{20,}/,
  /sk-or-v1-[a-f0-9]{20,}/,
  /AQ\.[A-Za-z0-9_-]{30,}/,
  /cfut_[A-Za-z0-9]{20,}/,
  /mstrl_[A-Za-z0-9_]{20,}/,
  // Providers a student can bring their own key for (BYOK). Test keys in the repo use another shape on purpose.
  /sk-ant-[A-Za-z0-9_-]{20,}/,
  /sk-proj-[A-Za-z0-9_-]{20,}/,
  /xai-[A-Za-z0-9]{40,}/,
  /fw_[A-Za-z0-9]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /ghp_[A-Za-z0-9]{30,}/,
  /gho_[A-Za-z0-9]{30,}/,
  /github_pat_[A-Za-z0-9_]{40,}/,
];

export function findSecrets(text) {
  return SECRET_PATTERNS.filter((p) => p.test(text)).map(String);
}
