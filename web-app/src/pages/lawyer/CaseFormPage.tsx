import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Banner,
  Button,
  Card,
  CardSkeleton,
  Input,
  Select,
  useToast,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { ApiError, casesService } from '../../services';
import { CASE_TYPES, COURTS } from '../../utils/constants';

export function CaseFormPage() {
  const { id } = useParams();
  const editId = id ? Number(id) : 0;
  const isEdit = editId > 0;
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data, loading: syncing } = useWorkspaceSync();

  const [title, setTitle] = useState('');
  const [caseType, setCaseType] = useState(CASE_TYPES[0]);
  const [court, setCourt] = useState(COURTS[0]);
  const [claimant, setClaimant] = useState('');
  const [respondent, setRespondent] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeReceipt, setFeeReceipt] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(!isEdit);

  useEffect(() => {
    if (!isEdit || hydrated || syncing) return;
    const existing = data.cases.find((c) => c.id === editId);
    if (existing) {
      setTitle(existing.title);
      setCaseType(existing.case_type || CASE_TYPES[0]);
      setCourt(existing.court || COURTS[0]);
      setClaimant(existing.claimant);
      setRespondent(existing.respondent);
      setFeeAmount(existing.fee_amount);
      setFeeReceipt(existing.fee_receipt);
      setHydrated(true);
    }
  }, [isEdit, editId, hydrated, syncing, data.cases]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;

    if (!title.trim() || !claimant.trim() || !respondent.trim()) {
      setError('Title, claimant name, and respondent name are required.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        case_type: caseType,
        court,
        claimant: claimant.trim(),
        respondent: respondent.trim(),
        fee_amount: feeAmount.trim(),
        fee_receipt: feeReceipt.trim(),
      };
      const saved = isEdit
        ? await casesService.update(editId, payload)
        : await casesService.create(payload);

      showToast(isEdit ? 'Case draft updated.' : 'Draft case created.', 'success');
      navigate(`/lawyer/cases/${saved.id}`, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save case.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        eyebrow={isEdit ? 'Edit Filing' : 'New Filing'}
        title={isEdit ? 'Edit Case Draft' : 'File a Civil Case'}
        subtitle="Save as a draft first, upload Plaint & Vakalatnama, then submit to the registry."
        backTo={isEdit ? `/lawyer/cases/${editId}` : '/lawyer'}
      />

      {isEdit && syncing && !hydrated ? (
        <CardSkeleton />
      ) : (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Case Title"
              placeholder="e.g. Ramesh Kumar vs. Kaveri Traders"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              maxChars={200}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Case Type"
                value={caseType}
                onChange={(e) => setCaseType(e.target.value)}
                options={CASE_TYPES.map((t) => ({ label: t, value: t }))}
              />
              <Select
                label="Court"
                value={court}
                onChange={(e) => setCourt(e.target.value)}
                options={COURTS.map((c) => ({ label: c, value: c }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Claimant (Plaintiff)"
                placeholder="Full name of claimant"
                value={claimant}
                onChange={(e) => {
                  setClaimant(e.target.value);
                  setError(null);
                }}
                maxChars={200}
                required
              />
              <Input
                label="Respondent (Defendant)"
                placeholder="Full name of respondent"
                value={respondent}
                onChange={(e) => {
                  setRespondent(e.target.value);
                  setError(null);
                }}
                maxChars={200}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Court Fee Amount (₹)"
                placeholder="e.g. 2500"
                value={feeAmount}
                onChange={(e) => setFeeAmount(e.target.value)}
                maxChars={40}
                helperText="Required before filing to court"
              />
              <Input
                label="Fee Receipt Reference"
                placeholder="e.g. REC-2026-0041"
                value={feeReceipt}
                onChange={(e) => setFeeReceipt(e.target.value)}
                maxChars={40}
                helperText="Required before filing to court"
              />
            </div>

            {error && <Banner variant="danger">{error}</Banner>}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-ce-border">
              <Button
                variant="outline"
                onClick={() => navigate(isEdit ? `/lawyer/cases/${editId}` : '/lawyer')}
              >
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                {isEdit ? 'Save changes' : 'Save draft'}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
