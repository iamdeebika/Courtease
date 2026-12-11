import { useState, type FormEvent } from 'react';
import { Bookmark, BookOpen, ExternalLink, FileText, Search } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Input,
  Select,
  useToast,
} from '../../components/ui';
import { ApiError, lawService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import type { LawResultDto } from '../../types/api';

export function LawSearchPage() {
  const { id } = useParams();
  const caseId = Number(id) || 0;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<LawResultDto[]>([]);
  const [nextOffset, setNextOffset] = useState(-1);
  const [statusMsg, setStatusMsg] = useState('');
  const [fallbackUrl, setFallbackUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const [savingRef, setSavingRef] = useState<string | null>(null);
  const [readerItem, setReaderItem] = useState<LawResultDto | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerPages, setReaderPages] = useState<Array<{ page: number; text: string }>>([]);
  const [readerError, setReaderError] = useState('');

  const backTo = user?.role === 'judge' ? `/judge/cases/${caseId}` : `/lawyer/cases/${caseId}`;

  async function runSearch(offset = 0) {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      showToast('Enter at least 2 characters to search.', 'error');
      return;
    }
    setSearching(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await lawService.search(trimmed, kind, offset);
      setHasSearched(true);
      setResults((prev) => (offset > 0 ? [...prev, ...res.results] : res.results));
      setNextOffset(res.next_offset);
      setStatusMsg(res.message || '');
      setFallbackUrl(res.fallback_url || '');
      if (res.status !== 'ok' && res.message) {
        setErrorMsg(res.message);
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to search Indian Kanoon right now.');
    } finally {
      setSearching(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    runSearch(0);
  }

  async function handleSave(item: LawResultDto) {
    setSavingRef(item.ref || item.title);
    try {
      await lawService.savePrecedent(caseId, item);
      showToast('Saved to case precedents.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not save precedent.', 'error');
    } finally {
      setSavingRef(null);
    }
  }

  async function openReader(item: LawResultDto) {
    setReaderItem(item);
    setReaderPages([]);
    setReaderError('');
    if (!item.ref) {
      setReaderError('No document ID available for inline page preview. Use Open Original Source.');
      return;
    }
    setReaderLoading(true);
    try {
      const res = await lawService.getPages(item.ref, 0, 5);
      if (res.status === 'ok') {
        setReaderPages(res.pages);
      } else {
        setReaderError(res.message || 'Unable to load judgment pages.');
      }
    } catch (err) {
      setReaderError(err instanceof ApiError ? err.message : 'Failed to fetch pages.');
    } finally {
      setReaderLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Legal Research"
        title="Indian Kanoon Law Search"
        subtitle="Search real Indian judgments and statutes via kanoon.dev and save citations to your case"
        backTo={caseId ? backTo : undefined}
        actions={
          caseId > 0 ? (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Bookmark className="h-4 w-4" />}
              onClick={() => navigate(`/cases/${caseId}/precedents`)}
            >
              Saved Precedents
            </Button>
          ) : undefined
        }
      />

      <Card>
        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-7">
            <Input
              label="Legal keywords, statutes, or case name"
              placeholder="e.g. specific performance readiness and willingness section 16(c)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="md:col-span-3">
            <Select
              label="Document kind"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              options={[
                { value: '', label: 'All (Judgments & Statutes)' },
                { value: 'judgment', label: 'Judgments' },
                { value: 'statute', label: 'Statutes' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" className="w-full" loading={searching} leftIcon={<Search className="h-4 w-4" />}>
              Search
            </Button>
          </div>
        </form>
      </Card>

      {errorMsg && (
        <Banner variant="warning" title="Search Notice">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{errorMsg}</span>
            {fallbackUrl && (
              <a
                href={fallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ce-teal font-semibold hover:underline"
              >
                Open on Indian Kanoon <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </Banner>
      )}

      {!hasSearched ? (
        <Card>
          <EmptyState
            icon={<BookOpen className="h-7 w-7 text-ce-teal" />}
            title="Search Indian Kanoon.dev"
            description="Enter legal keywords, statutory sections, or case names above. Avoid entering personal emails, phone numbers, or internal case codes."
          />
        </Card>
      ) : results.length === 0 && !searching ? (
        <Card>
          <EmptyState
            icon={<Search className="h-7 w-7 text-ce-muted" />}
            title="No matching results"
            description={statusMsg || 'Try broader legal keywords or search directly on Indian Kanoon.'}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {results.map((item, idx) => (
            <Card key={`${item.ref || item.title}-${idx}`}>
              <CardHeader
                title={item.title}
                subtitle={[item.court, item.date, item.page ? `Page ${item.page}` : ''].filter(Boolean).join(' · ')}
                action={item.kind ? <Badge tone="navy">{item.kind}</Badge> : undefined}
              />
              {item.snippet && <p className="text-sm text-ce-navy mb-4">{item.snippet}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                  onClick={() => openReader(item)}
                >
                  Read Pages
                </Button>
                <Button
                  size="sm"
                  leftIcon={<Bookmark className="h-3.5 w-3.5" />}
                  loading={savingRef === (item.ref || item.title)}
                  onClick={() => handleSave(item)}
                >
                  Save Precedent
                </Button>
                {(item.page_url || item.source_url) && (
                  <a
                    href={item.page_url || item.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ce-teal hover:underline ml-auto"
                  >
                    Open Original Source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </Card>
          ))}

          {nextOffset >= 0 && (
            <div className="flex justify-center">
              <Button variant="outline" loading={searching} onClick={() => runSearch(nextOffset)}>
                Load More Results
              </Button>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={Boolean(readerItem)}
        onClose={() => setReaderItem(null)}
        title={readerItem?.title || 'Judgment Pages'}
      >
        {readerLoading ? (
          <p className="text-sm text-ce-muted">Loading pages from kanoon.dev...</p>
        ) : readerError ? (
          <Banner variant="warning" title="Preview Unavailable">
            {readerError}
          </Banner>
        ) : readerPages.length === 0 ? (
          <p className="text-sm text-ce-muted">No text pages returned for this document.</p>
        ) : (
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            {readerPages.map((p) => (
              <div key={p.page} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-3.5">
                <p className="text-xs font-bold text-ce-teal mb-1">Page {p.page}</p>
                <p className="text-sm text-ce-navy whitespace-pre-line">{p.text}</p>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  );
}
