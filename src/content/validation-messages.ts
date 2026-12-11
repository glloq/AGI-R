interface Issue {
  readonly code?: string;
  readonly path?: readonly PropertyKey[];
  readonly message?: string;
  readonly minimum?: unknown;
  readonly maximum?: unknown;
  readonly keys?: readonly string[];
  readonly expected?: unknown;
}

/**
 * French, path-aware text for validation issues. zod/mini ships no locale (smaller startup), so
 * generic issues are described here; custom rule messages are kept as written.
 */
export function describeIssue(issue: Issue) {
  const where = issue.path?.length ? `${issue.path.map(String).join('.')} : ` : '';
  switch (issue.code) {
    case 'too_small': return `${where}valeur trop petite (minimum ${String(issue.minimum)}).`;
    case 'too_big': return `${where}valeur trop grande (maximum ${String(issue.maximum)}).`;
    case 'invalid_type': return `${where}type invalide${issue.expected ? ` (${String(issue.expected)} attendu)` : ''}.`;
    // A new optional field keeps the schema version (docs/80 R1): an older Studio meets it as an unknown key.
    case 'unrecognized_keys': return `${where}clé inconnue ${issue.keys?.join(', ') ?? ''} (fichier venu d’un Studio plus récent ? recharger la page).`;
    case 'invalid_value': return `${where}valeur non autorisée.`;
    case 'invalid_format': return `${where}format invalide.`;
    case 'invalid_union': return `${where}type de mécanisme ou valeur inconnue.`;
    default: return `${where}${issue.message ?? 'valeur invalide.'}`;
  }
}

export function describeError(error: unknown) {
  const issues = (error as { issues?: Issue[] } | null)?.issues;
  if (Array.isArray(issues) && issues.length) return issues.slice(0, 6).map(describeIssue).join(' ');
  return error instanceof Error ? error.message : String(error);
}
