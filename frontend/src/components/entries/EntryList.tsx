import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { entryService } from '@/services/entryService';
import type { Entry } from 'shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  Search,
  Calendar,
  Tag as TagIcon,
  Clock,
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

export function EntryList() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const result = await entryService.listEntries({
        search: searchQuery || undefined,
        tag: selectedTag || undefined,
        limit: 50,
      });
      setEntries(result.entries);
    } catch (error) {
      console.error('Failed to load entries:', error);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedTag]);

  useEffect(() => {
    loadEntries();
    loadTags();
  }, [searchQuery, selectedTag, loadEntries]);

  const loadTags = async () => {
    try {
      const allTags = await entryService.getAllTags();
      setTags(allTags);
    } catch (error) {
      console.error('Failed to load tags:', error);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this entry?')) {
      try {
        await entryService.deleteEntry(id);
        loadEntries();
      } catch (error) {
        console.error('Failed to delete entry:', error);
      }
    }
  };

  const getPreview = (content: string, maxLength: number = 120) => {
    const text = content.replace(/<[^>]*>/g, ''); // Strip HTML
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  };

  return (
    <div className="container mx-auto max-w-5xl p-4 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your Diary</h1>
          <p className="text-muted-foreground">Manage and search your encrypted thoughts.</p>
        </div>
        <Button onClick={() => navigate('/entries/new')} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" />
          New Entry
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search entries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={selectedTag === null ? "default" : "outline"}
            size="sm"
            onClick={() => setSelectedTag(null)}
          >
            All
          </Button>
          {tags.map((tag) => (
            <Button
              key={tag}
              variant={selectedTag === tag ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedTag(tag)}
              className="gap-1"
            >
              <TagIcon className="h-3 w-3" />
              {tag}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Decrypting entries...</p>
        </div>
      ) : entries.length === 0 ? (
        <Card className="border-dashed py-10">
          <CardContent className="flex flex-col items-center justify-center gap-4 text-center">
            <div className="bg-muted rounded-full p-4">
              <Plus className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <p className="text-lg font-medium">No entries found</p>
              <p className="text-sm text-muted-foreground">
                {searchQuery || selectedTag
                  ? "Try adjusting your filters or search query."
                  : "Start writing your first encrypted diary entry!"}
              </p>
            </div>
            <Button variant="outline" onClick={() => navigate('/entries/new')}>
              Add your first entry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {entries.map((entry) => (
            <Card
              key={entry.id}
              className="group cursor-pointer hover:border-primary/50 transition-colors flex flex-col"
              onClick={() => navigate(`/entries/${entry.id}`)}
            >
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start gap-2">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 text-primary font-medium">
                      <Calendar className="h-3 w-3" />
                      <span className="text-xs uppercase tracking-wider font-semibold">
                        {format(new Date(entry.createdAt), 'MMM d, yyyy')}
                      </span>
                    </div>
                    <CardTitle className="text-lg line-clamp-1">
                      {entry.metadata.mood ? `${entry.metadata.mood} ` : ''}
                      {getPreview(entry.content, 30)}
                    </CardTitle>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" className="h-8 w-8 -mr-2">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => navigate(`/entries/${entry.id}/edit`)}>
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={(e) => handleDelete(e, entry.id)}
                      >
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
                  {getPreview(entry.content)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {entry.metadata.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0 uppercase">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </CardContent>
              <div className="p-4 pt-0 mt-auto flex items-center justify-between text-[11px] text-muted-foreground border-t bg-muted/30">
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {format(new Date(entry.updatedAt), 'h:mm a')}
                </div>
                <span>{entry.metadata.wordCount} words</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
