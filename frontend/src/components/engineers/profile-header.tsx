import { ExternalLink, Ban } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { EngineerProfile } from '@/lib/api/engineers';

interface ProfileHeaderProps {
  profile: EngineerProfile;
  primaryVentureName?: string;
}

function getInitials(name: string): string {
  return name
    .split(/[\s_-]+/)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function ProfileHeader({ profile, primaryVentureName }: ProfileHeaderProps) {
  const displayLabel = profile.display_name ?? profile.github_username;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:gap-6">
      <Avatar className="size-16 sm:size-20">
        {profile.avatar_url && (
          <AvatarImage src={profile.avatar_url} alt={displayLabel} />
        )}
        <AvatarFallback className="text-lg sm:text-xl">
          {getInitials(displayLabel)}
        </AvatarFallback>
      </Avatar>

      <div className="flex flex-col items-center gap-1.5 sm:items-start">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start sm:gap-3">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{displayLabel}</h1>
          {profile.is_excluded && (
            <Badge variant="destructive" className="gap-1">
              <Ban className="size-3" />
              Excluded
            </Badge>
          )}
        </div>

        <a
          href={`https://github.com/${profile.github_username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          @{profile.github_username}
          <ExternalLink className="size-3" />
        </a>

        {primaryVentureName && (
          <p className="text-sm text-muted-foreground">
            Primary venture: <span className="font-medium text-foreground">{primaryVentureName}</span>
          </p>
        )}
      </div>
    </div>
  );
}
