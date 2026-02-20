import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Editor } from '@/components/editor/Editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Save, ArrowLeft, Tag as TagIcon } from 'lucide-react';
import { entryService } from '@/services/entryService';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/store/authStore';
import { attachmentService } from '@/services/attachmentService';
import { type AttachmentRecord } from '@/services/db';
import { Paperclip, X } from 'lucide-react';

export function EntryEditor() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [content, setContent] = useState('');
    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState('');
    const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const isAuthenticated = useAuthStore(state => state.isAuthenticated);

    const loadEntry = useCallback(async (entryId: string) => {
        try {
            setLoading(true);
            const entry = await entryService.getEntry(entryId);
            if (entry) {
                setContent(entry.content);
                setTags(entry.metadata.tags || []);
            } else {
                navigate('/entries');
            }
        } catch (error) {
            console.error('Failed to load entry:', error);
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    const loadAttachments = useCallback(async (entryId: string) => {
        const list = await attachmentService.listAttachments(entryId);
        setAttachments(list);
    }, []);

    useEffect(() => {
        if (!isAuthenticated) {
            navigate('/login');
            return;
        }

        if (id) {
            loadEntry(id);
            loadAttachments(id);
        }
    }, [id, isAuthenticated, navigate, loadEntry, loadAttachments]);

    const handleSave = async () => {
        if (!content.trim()) return;

        try {
            setSaving(true);
            if (id) {
                await entryService.updateEntry(id, content, { tags });
            } else {
                await entryService.createEntry(content, { tags });
            }
            navigate('/entries');
        } catch (error) {
            console.error('Failed to save entry:', error);
        } finally {
            setSaving(false);
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!id) {
            alert('Please save the entry first before adding attachments.');
            return;
        }
        const file = e.target.files?.[0];
        if (file) {
            try {
                setLoading(true);
                await attachmentService.saveAttachment(id, file);
                await loadAttachments(id);
            } catch (error) {
                console.error('Failed to save attachment:', error);
            } finally {
                setLoading(false);
            }
        }
    };

    const removeAttachment = async (attachmentId: string) => {
        if (confirm('Delete this attachment?')) {
            await attachmentService.deleteAttachment(attachmentId);
            setAttachments(prev => prev.filter(a => a.id !== attachmentId));
        }
    };

    const addTag = () => {
        const tag = tagInput.trim();
        if (tag && !tags.includes(tag)) {
            setTags([...tags, tag]);
        }
        setTagInput('');
    };

    const removeTag = (tagToRemove: string) => {
        setTags(tags.filter(tag => tag !== tagToRemove));
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        );
    }

    return (
        <div className="container mx-auto max-w-4xl p-4 flex flex-col flex-1 gap-4">
            <div className="flex items-center justify-between mb-4">
                <Button variant="ghost" onClick={() => navigate(-1)} className="gap-2">
                    <ArrowLeft className="h-4 w-4" />
                    Back
                </Button>
                <Button onClick={handleSave} disabled={saving || !content.trim()}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Save className="mr-2 h-4 w-4" />
                    Save
                </Button>
            </div>

            <div className="flex-1 flex flex-col gap-4 overflow-hidden">
                <Editor
                    content={content}
                    onChange={setContent}
                    className="h-full min-h-[40vh]"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Tags Section */}
                    <div className="flex flex-col gap-2 p-4 border rounded-md bg-card">
                        <div className="flex items-center gap-2">
                            <TagIcon className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm font-medium">Tags</span>
                        </div>
                        <div className="flex flex-wrap gap-2 mb-2">
                            {tags.map(tag => (
                                <Badge key={tag} variant="secondary" className="gap-1 px-2 py-0.5">
                                    {tag}
                                    <button onClick={() => removeTag(tag)} className="ml-1 hover:text-destructive">×</button>
                                </Badge>
                            ))}
                        </div>
                        <div className="flex gap-2">
                            <Input
                                value={tagInput}
                                onChange={(e) => setTagInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && addTag()}
                                placeholder="Add a tag..."
                                className="h-8 text-sm"
                            />
                            <Button variant="secondary" size="sm" onClick={addTag} disabled={!tagInput.trim()}>
                                Add
                            </Button>
                        </div>
                    </div>

                    {/* Attachments Section */}
                    <div className="flex flex-col gap-2 p-4 border rounded-md bg-card">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Paperclip className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm font-medium">Attachments</span>
                            </div>
                            <label className="cursor-pointer">
                                <span className="text-xs text-primary hover:underline font-medium">Add File</span>
                                <input
                                    type="file"
                                    className="hidden"
                                    onChange={handleFileChange}
                                    accept="image/*"
                                />
                            </label>
                        </div>
                        <div className="flex flex-col gap-2 max-h-[120px] overflow-y-auto pr-1">
                            {attachments.length === 0 && (
                                <p className="text-xs text-muted-foreground italic">No attachments yet.</p>
                            )}
                            {attachments.map(att => (
                                <div key={att.id} className="flex items-center justify-between p-2 rounded bg-muted/50 text-xs border border-transparent hover:border-muted-foreground/30 transition-colors">
                                    <span className="truncate flex-1 mr-2">{att.id.substring(0, 8)}... ({Math.round(att.size / 1024)} KB)</span>
                                    <button
                                        onClick={() => removeAttachment(att.id)}
                                        className="text-muted-foreground hover:text-destructive"
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
