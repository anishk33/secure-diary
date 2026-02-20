import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { entryService } from '@/services/entryService';
import type { Entry } from 'shared';
import { Button } from '@/components/ui/button';
import { CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Edit3,
  Trash2,
  Calendar,
  Clock,
  MapPin,
  Loader2,
  MoreVertical
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';
import { useAuthStore } from '@/store/authStore';

export function EntryDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(true);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);

  const loadEntry = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const loaded = await entryService.getEntry(id);
      if (loaded) {
        setEntry(loaded);
      } else {
        navigate('/entries');
      }
    } catch (error) {
      console.error('Failed to load entry:', error);
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (id) {
      loadEntry();
    }
  }, [id, isAuthenticated, navigate, loadEntry]);

  const handleDelete = async () => {
    if (!id) return;
    if (confirm('Are you sure you want to delete this entry?')) {
      try {
        await entryService.deleteEntry(id);
        navigate('/entries');
      } catch (error) {
        console.error('Failed to delete entry:', error);
      }
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="container mx-auto p-4 flex flex-col items-center justify-center h-screen gap-4">
        <p className="text-muted-foreground">Entry not found.</p>
        <Button variant="outline" onClick={() => navigate('/entries')}>
          Back to list
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl p-4 space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => navigate('/entries')} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate(`/entries/${id}/edit`)} className="gap-2">
            <Edit3 className="h-4 w-4" />
            Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                className="text-destructive"
                onClick={handleDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Entry
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <article className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <header className="p-8 border-b bg-muted/30">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {format(new Date(entry.createdAt), 'MMMM d, yyyy')}
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {format(new Date(entry.createdAt), 'h:mm a')}
              </div>
              {entry.metadata.location && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" />
                  {entry.metadata.location}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              {entry.metadata.mood && (
                <div className="flex items-center gap-2">
                  <span className="text-4xl" role="img" aria-label="Mood">
                    {entry.metadata.mood}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {entry.metadata.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="px-3 py-1 uppercase tracking-tight text-[10px]">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </header>

        <CardContent className="p-8 prose prose-slate max-w-none dark:prose-invert prose-headings:font-bold prose-p:leading-relaxed prose-a:text-primary">
          <div
            dangerouslySetInnerHTML={{ __html: entry.content }}
            className="tiptap-content"
          />
        </CardContent>

        <footer className="px-8 py-4 bg-muted/20 border-t flex flex-wrap items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            <span>{entry.metadata.wordCount} words</span>
            <span className="w-1 h-1 rounded-full bg-muted-foreground/30" />
            <span>Last updated {format(new Date(entry.updatedAt), 'MMM d, yyyy HH:mm')}</span>
          </div>
        </footer>
      </article>
    </div>
  );
}
