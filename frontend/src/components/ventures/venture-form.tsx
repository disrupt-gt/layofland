'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createVenture } from '@/lib/api/ventures';
import { Plus, X, Loader2 } from 'lucide-react';

export function VentureForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [githubOrg, setGithubOrg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setName('');
    setGithubOrg('');
    setError(null);
    setSubmitting(false);
  }

  function handleClose() {
    setOpen(false);
    reset();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedOrg = githubOrg.trim();

    if (!trimmedName) {
      setError('Venture name is required.');
      return;
    }
    if (!trimmedOrg) {
      setError('GitHub organization is required.');
      return;
    }

    setSubmitting(true);

    try {
      await createVenture({ name: trimmedName, github_org: trimmedOrg });
      handleClose();
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create venture.',
      );
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Add Venture
      </Button>
    );
  }

  return (
    <Card className="max-w-lg">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">New Venture</CardTitle>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleClose}
          aria-label="Close form"
        >
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="venture-name"
              className="text-sm font-medium leading-none"
            >
              Venture Name
            </label>
            <input
              id="venture-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Acme Corp"
              className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
              disabled={submitting}
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="venture-github-org"
              className="text-sm font-medium leading-none"
            >
              GitHub Organization
            </label>
            <input
              id="venture-github-org"
              type="text"
              value={githubOrg}
              onChange={(e) => setGithubOrg(e.target.value)}
              placeholder="e.g. acme-corp"
              className="flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
              disabled={submitting}
            />
          </div>

          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Venture
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
