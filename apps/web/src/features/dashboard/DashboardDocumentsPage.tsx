import { useEffect, useRef, useState } from 'react';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_STATUSES,
  type ClientDto,
  type DocumentCategory,
  type DocumentDto,
  type DocumentStatus,
  type LeaseDto,
  type PropertyDto,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Eraser,
  FileSignature,
  FileText,
  PenTool,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';

interface DocumentTemplateItem {
  key: 'lease_agreement' | 'offer_sheet' | 'move_in_checklist' | 'welcome_packet' | 'team_handbook';
  title: string;
  category: DocumentCategory;
  description: string;
  tokens: string[];
  body: string;
}

function renderFormattedLines(markdown: string) {
  return markdown.split('\n').map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-3" />;
    if (trimmed === '---') {
      return <hr key={idx} className="my-4 border-t border-[#C6A255]/45" />;
    }
    if (trimmed.startsWith('# ')) {
      return (
        <h1
          key={idx}
          className="font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]"
        >
          {trimmed.slice(2)}
        </h1>
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h2
          key={idx}
          className="pt-3 font-display text-base font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]"
        >
          {trimmed.slice(3)}
        </h2>
      );
    }
    if (trimmed.startsWith('- [ ] ') || trimmed.startsWith('- [x] ')) {
      const checked = trimmed.startsWith('- [x] ');
      return (
        <div key={idx} className="flex items-start gap-2.5 text-sm text-[#333333]">
          <span
            className={cn(
              'mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px]',
              checked
                ? 'border-[#C6A255] bg-[#0A0A0A] text-[#C6A255]'
                : 'border-[#0A0A0A]/30 bg-white',
            )}
          >
            {checked ? '✓' : ''}
          </span>
          <span>{trimmed.slice(6)}</span>
        </div>
      );
    }
    if (trimmed.startsWith('- ') || /^\d+\.\s/.test(trimmed)) {
      return (
        <p key={idx} className="pl-3 text-sm leading-relaxed text-[#333333]">
          {trimmed}
        </p>
      );
    }
    // Bold **text** inline formatting safely
    const segments = trimmed.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={idx} className="text-sm leading-relaxed text-[#333333]">
        {segments.map((seg, sIdx) =>
          seg.startsWith('**') && seg.endsWith('**') ? (
            <strong key={sIdx} className="font-semibold text-[#0A0A0A]">
              {seg.slice(2, -2)}
            </strong>
          ) : (
            <span key={sIdx}>{seg}</span>
          ),
        )}
      </p>
    );
  });
}

export function DashboardDocumentsPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [sectionView, setSectionView] = useState<'studio' | 'guides'>('studio');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<DocumentCategory>('custom');
  const [draftStatus, setDraftStatus] = useState<DocumentStatus>('draft');
  const [draftMarkdown, setDraftMarkdown] = useState('');

  // Template Modal state
  const [tplOpen, setTplOpen] = useState(false);
  const [tplKey, setTplKey] = useState<DocumentTemplateItem['key']>('lease_agreement');
  const [tplLeaseId, setTplLeaseId] = useState('');
  const [tplClientId, setTplClientId] = useState('');
  const [tplPropertyId, setTplPropertyId] = useState('');

  // In-App Signature Pad Modal state
  const [signOpen, setSignOpen] = useState(false);
  const [signerName, setSignerName] = useState(profile?.full_name || '');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const canDelete = profile?.role === 'owner' || profile?.role === 'manager';

  const { data: docsRes, isLoading } = useQuery({
    queryKey: ['in-app-documents', sectionView, categoryFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '100' });
      if (sectionView === 'guides') params.set('category', 'internal_doc');
      else if (categoryFilter) params.set('category', categoryFilter);
      return apiClient.getList<DocumentDto>(`/documents?${params.toString()}`);
    },
  });

  const { data: templatesRes } = useQuery({
    queryKey: ['document-templates'],
    queryFn: async () => apiClient.getList<DocumentTemplateItem>('/documents/templates'),
  });

  const { data: leasesRes } = useQuery({
    queryKey: ['doc-picker-leases'],
    enabled: tplOpen,
    queryFn: async () => apiClient.getList<LeaseDto>('/leases?limit=50'),
  });

  const { data: clientsRes } = useQuery({
    queryKey: ['doc-picker-clients'],
    enabled: tplOpen,
    queryFn: async () => apiClient.getList<ClientDto>('/clients?limit=50'),
  });

  const { data: propsRes } = useQuery({
    queryKey: ['doc-picker-props'],
    enabled: tplOpen,
    queryFn: async () => apiClient.getList<PropertyDto>('/properties?limit=50'),
  });

  const docs = docsRes?.data ?? [];
  const selectedDoc = docs.find((d) => d.id === selectedId) ?? docs[0] ?? null;

  useEffect(() => {
    if (selectedDoc) {
      setSelectedId(selectedDoc.id);
      setDraftTitle(selectedDoc.title);
      setDraftCategory(selectedDoc.category);
      setDraftStatus(selectedDoc.status);
      setDraftMarkdown(selectedDoc.content_markdown);
    }
  }, [selectedDoc?.id, selectedDoc?.version]);

  const createBlankMutation = useMutation({
    mutationFn: (payload?: { title?: string; category?: DocumentCategory; content?: string }) =>
      apiClient.post<DocumentDto>('/documents', {
        title: payload?.title ?? (sectionView === 'guides' ? 'New Team Guide' : 'Untitled Document'),
        category: payload?.category ?? (sectionView === 'guides' ? 'internal_doc' : 'custom'),
        content_markdown:
          payload?.content ??
          `# ${payload?.title ?? 'New Document'}\n\nWrite or edit content here directly in-app.`,
        status: 'draft',
      }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['in-app-documents'] });
      setSelectedId(res.data.id);
      toast({ title: 'Document created', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Create failed', description: err.message, variant: 'error' });
    },
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<DocumentDto>(`/documents/${selectedDoc!.id}`, {
        title: draftTitle,
        category: draftCategory,
        status: draftStatus,
        content_markdown: draftMarkdown,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['in-app-documents'] });
      toast({ title: 'Document saved cleanly', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Save failed', description: err.message, variant: 'error' });
    },
  });

  const renderTemplateMutation = useMutation({
    mutationFn: (overrideKey?: DocumentTemplateItem['key']) =>
      apiClient.post<DocumentDto>('/documents/render-template', {
        template_key: overrideKey ?? tplKey,
        lease_id: overrideKey ? null : tplLeaseId || null,
        client_id: overrideKey ? null : tplClientId || null,
        property_id: overrideKey ? null : tplPropertyId || null,
        save_as_draft: true,
      }),
    onSuccess: async (res) => {
      setTplOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['in-app-documents'] });
      setSelectedId(res.data.id);
      toast({ title: 'Generated from template', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Template failed', description: err.message, variant: 'error' });
    },
  });

  const signMutation = useMutation({
    mutationFn: (signatureDataUrl: string) =>
      apiClient.post<DocumentDto>(`/documents/${selectedDoc!.id}/sign`, {
        signed_by: signerName.trim(),
        signature_data_url: signatureDataUrl,
      }),
    onSuccess: async () => {
      setSignOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['in-app-documents'] });
      await queryClient.invalidateQueries({ queryKey: ['in-app-notifications'] });
      toast({ title: 'Document signed & filed in-app', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Signature failed', description: err.message, variant: 'error' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/documents/${id}`),
    onSuccess: async () => {
      setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ['in-app-documents'] });
      toast({ title: 'Document deleted', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Delete failed', description: err.message, variant: 'error' });
    },
  });

  // Canvas signature helpers
  const initCanvasBg = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0A0A0A';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    setHasStroke(false);
  };

  useEffect(() => {
    if (signOpen) {
      setTimeout(initCanvasBg, 40);
    }
  }, [signOpen]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handleSignConfirm = () => {
    if (!signerName.trim()) {
      toast({ title: 'Enter signer full name', variant: 'error' });
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!hasStroke) {
      // Draw clean typographic signature fallback onto canvas cleanly
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#0A0A0A';
        ctx.font = 'italic 32px Georgia, serif';
        ctx.fillText(signerName.trim(), 24, 90);
      }
    }
    const dataUrl = canvas.toDataURL('image/png');
    signMutation.mutate(dataUrl);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/10 pb-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#B8933F]">
            100% In-App Studio &amp; Vault
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#0A0A0A]">
            Documents, Signing &amp; Team Playbooks
          </h1>
          <p className="mt-1 text-sm text-[#525252]">
            Draft contracts from live CRM data, sign directly inside the app, and maintain internal team guides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-full border border-[#0A0A0A]/15 bg-[#FAF9F6] p-1">
            <button
              type="button"
              onClick={() => setSectionView('studio')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-colors',
                sectionView === 'studio'
                  ? 'bg-[#0A0A0A] text-white'
                  : 'text-[#525252] hover:text-[#0A0A0A]',
              )}
            >
              Contracts &amp; Templates
            </button>
            <button
              type="button"
              onClick={() => setSectionView('guides')}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-colors',
                sectionView === 'guides'
                  ? 'bg-[#0A0A0A] text-white'
                  : 'text-[#525252] hover:text-[#0A0A0A]',
              )}
            >
              System Documentation
            </button>
          </div>

          <Button size="sm" variant="outline" onClick={() => setTplOpen(true)}>
            <Sparkles className="h-3.5 w-3.5 text-[#C6A255]" />
            <span>Generate from Template</span>
          </Button>
          <Button size="sm" onClick={() => createBlankMutation.mutate({})}>
            <Plus className="h-3.5 w-3.5" />
            <span>New Document</span>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Document Index */}
        <aside className="space-y-3 lg:col-span-3">
          {sectionView === 'studio' && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-xs font-medium text-[#0A0A0A]"
            >
              <option value="">All Categories</option>
              {DOCUMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace('_', ' ')}
                </option>
              ))}
            </select>
          )}

          <div className="divide-y divide-[#0A0A0A]/10 border-y border-[#0A0A0A]/10 bg-white">
            {isLoading ? (
              <div className="p-4">
                <TableSkeleton />
              </div>
            ) : docs.length === 0 ? (
              <div className="p-5 text-center text-xs text-[#6B7280]">
                {sectionView === 'guides'
                  ? 'No internal guides yet. Generate the Team Operations Guide or create one.'
                  : 'No documents yet. Generate from a template or start blank.'}
              </div>
            ) : (
              docs.map((doc) => {
                const active = doc.id === selectedDoc?.id;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedId(doc.id)}
                    className={cn(
                      'w-full px-3.5 py-3 text-left transition-colors',
                      active
                        ? 'border-l-2 border-l-[#C6A255] bg-[#FAF9F6]'
                        : 'hover:bg-[#FAF9F6]/60',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#B8933F]">
                        {doc.category.replace('_', ' ')}
                      </span>
                      <Badge
                        variant={
                          doc.status === 'signed'
                            ? 'success'
                            : doc.status === 'sent'
                              ? 'warning'
                              : 'secondary'
                        }
                        className="text-[10px] capitalize"
                      >
                        {doc.status}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate font-display text-sm font-semibold text-[#0A0A0A]">
                      {doc.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#737373]">
                      v{doc.version} · Updated {formatDate(doc.updated_at)}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Split-Pane Studio: Editor + Editorial Preview Sheet */}
        <section className="lg:col-span-9">
          {!selectedDoc ? (
            <EmptyState
              icon={sectionView === 'guides' ? <BookOpen className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
              title="Select or Generate a Document"
              description="Everything renders, edits, and signs cleanly inside this workspace."
              action={
                sectionView === 'guides' ? (
                  <Button
                    size="sm"
                    onClick={() => renderTemplateMutation.mutate('team_handbook')}
                  >
                    <BookOpen className="h-3.5 w-3.5 text-[#C6A255]" />
                    <span>Load Starter Playbook</span>
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setTplOpen(true)}>
                    <Sparkles className="h-3.5 w-3.5 text-[#C6A255]" />
                    <span>Generate from Template</span>
                  </Button>
                )
              }
            />
          ) : (
            <div className="space-y-4">
              {/* Editor Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C6A255]/35 pb-4">
                <div className="flex flex-1 flex-wrap items-center gap-2.5">
                  <Input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="max-w-xs font-display font-semibold"
                    placeholder="Document title"
                  />
                  <select
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as DocumentCategory)}
                    className="h-10 rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-xs capitalize"
                  >
                    {DOCUMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                  <select
                    value={draftStatus}
                    onChange={(e) => setDraftStatus(e.target.value as DocumentStatus)}
                    className="h-10 rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-xs capitalize"
                  >
                    {DOCUMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saveMutation.isPending}
                    onClick={() => saveMutation.mutate()}
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saveMutation.isPending ? 'Saving...' : 'Save'}</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setSignOpen(true)}
                    className="hover:bg-[#C6A255] hover:text-[#0A0A0A]"
                  >
                    <PenTool className="h-3.5 w-3.5 text-[#C6A255]" />
                    <span>{selectedDoc.status === 'signed' ? 'Re-Sign' : 'Sign In-App'}</span>
                  </Button>
                  {canDelete && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteMutation.mutate(selectedDoc.id)}
                      aria-label="Delete document"
                    >
                      <Trash2 className="h-4 w-4 text-[#DC2626]" />
                    </Button>
                  )}
                </div>
              </div>

              {/* Split Pane */}
              <div className="grid gap-6 xl:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-[#6B7280]">
                    <span>Markdown Source</span>
                    <span>Version {selectedDoc.version}</span>
                  </div>
                  <Textarea
                    value={draftMarkdown}
                    onChange={(e) => setDraftMarkdown(e.target.value)}
                    rows={20}
                    className="min-h-[480px] font-mono text-xs leading-relaxed"
                  />
                </div>

                {/* Live Editorial Sheet Preview */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.16em] text-[#B8933F]">
                    <span>Live Document Preview</span>
                    {selectedDoc.status === 'signed' && (
                      <span className="inline-flex items-center gap-1 text-[#15803D]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Signed
                      </span>
                    )}
                  </div>

                  <div className="min-h-[480px] rounded-2xl border border-[#C6A255]/40 bg-[#FAF9F6] p-7">
                    <div className="space-y-2">{renderFormattedLines(draftMarkdown)}</div>

                    {selectedDoc.status === 'signed' && selectedDoc.signed_by && (
                      <div className="mt-8 border-t border-[#C6A255]/60 pt-5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#B8933F]">
                          Executed In-App Signature
                        </p>
                        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                          <div>
                            {selectedDoc.signature_data_url && (
                              <img
                                src={selectedDoc.signature_data_url}
                                alt={`Signature of ${selectedDoc.signed_by}`}
                                className="h-16 w-auto rounded border border-[#0A0A0A]/10 bg-white px-2"
                              />
                            )}
                            <p className="mt-2 font-display text-sm font-semibold text-[#0A0A0A]">
                              {selectedDoc.signed_by}
                            </p>
                          </div>
                          {selectedDoc.signed_at && (
                            <p className="text-xs text-[#6B7280]">
                              Timestamp: {new Date(selectedDoc.signed_at).toLocaleString()}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Generate from Template Modal */}
      <Modal
        open={tplOpen}
        onClose={() => setTplOpen(false)}
        title="Generate from Template"
        description="Auto-populate contract and checklist tokens from live records."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Template</Label>
            <select
              value={tplKey}
              onChange={(e) => setTplKey(e.target.value as DocumentTemplateItem['key'])}
              className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
            >
              {(templatesRes?.data ?? []).map((t) => (
                <option key={t.key} value={t.key}>
                  {t.title} ({t.category.replace('_', ' ')})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Link Lease (optional — fills dates &amp; rent)</Label>
            <select
              value={tplLeaseId}
              onChange={(e) => setTplLeaseId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
            >
              <option value="">None</option>
              {(leasesRes?.data ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.start_date} → {l.end_date} ({l.monthly_rent}/mo · {l.status})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Client (optional)</Label>
              <select
                value={tplClientId}
                onChange={(e) => setTplClientId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                <option value="">Auto from lease</option>
                {(clientsRes?.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Property (optional)</Label>
              <select
                value={tplPropertyId}
                onChange={(e) => setTplPropertyId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#0A0A0A]/15 bg-white px-3 text-sm"
              >
                <option value="">Auto from lease</option>
                {(propsRes?.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTplOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={renderTemplateMutation.isPending}
              onClick={() => renderTemplateMutation.mutate(undefined)}
            >
              <FileSignature className="h-4 w-4 text-[#C6A255]" />
              <span>{renderTemplateMutation.isPending ? 'Generating...' : 'Create Document'}</span>
            </Button>
          </div>
        </div>
      </Modal>

      {/* In-App Signature Pad Modal */}
      <Modal
        open={signOpen}
        onClose={() => setSignOpen(false)}
        title="Sign Document In-App"
        description="Draw your signature below or type your full name to generate an executed signature stamp."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="signer-name">Signer Full Name</Label>
            <Input
              id="signer-name"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder="e.g. Elena Reyes"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Signature Pad</Label>
              <button
                type="button"
                onClick={initCanvasBg}
                className="inline-flex items-center gap-1 text-xs text-[#6B7280] hover:text-[#0A0A0A]"
              >
                <Eraser className="h-3 w-3" />
                <span>Clear</span>
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={520}
              height={160}
              onPointerDown={(e) => {
                const canvas = canvasRef.current;
                const ctx = canvas?.getContext('2d');
                if (!canvas || !ctx) return;
                drawingRef.current = true;
                setHasStroke(true);
                const pos = getPointerPos(e);
                ctx.beginPath();
                ctx.moveTo(pos.x, pos.y);
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current) return;
                const ctx = canvasRef.current?.getContext('2d');
                if (!ctx) return;
                const pos = getPointerPos(e);
                ctx.lineTo(pos.x, pos.y);
                ctx.stroke();
              }}
              onPointerUp={() => {
                drawingRef.current = false;
              }}
              onPointerLeave={() => {
                drawingRef.current = false;
              }}
              className="w-full touch-none rounded-xl border border-[#C6A255]/50 bg-white"
            />
            <p className="text-[11px] text-[#6B7280]">
              Leave canvas blank to auto-render an editorial typographic signature from your name.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setSignOpen(false)}>
              Cancel
            </Button>
            <Button disabled={signMutation.isPending} onClick={handleSignConfirm}>
              <CheckCircle2 className="h-4 w-4 text-[#C6A255]" />
              <span>{signMutation.isPending ? 'Signing...' : 'Confirm & Sign Document'}</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
