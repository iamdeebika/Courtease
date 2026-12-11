import { useMemo, useState, type FormEvent } from 'react';
import { CheckSquare, MessageSquare, Send, StickyNote, UserPlus } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  Input,
  Select,
  useToast,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { ApiError, teamService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import { caseLabel, formatTimestamp, sideOfCase } from '../../utils/caseHelpers';

export function TeamPage() {
  const { id } = useParams();
  const caseId = Number(id);
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, error, reload } = useWorkspaceSync();

  const me = user?.id ?? 0;
  const c = useMemo(() => data.cases.find((item) => item.id === caseId), [data.cases, caseId]);
  const side = c ? sideOfCase(c, me) : null;
  const teamIds = useMemo(
    () => (c && side ? (side === 'claimant' ? c.claimant_team : c.respondent_team) : []),
    [c, side],
  );
  const isLead = teamIds[0] === me;

  const userName = useMemo(() => {
    const map = new Map<number, string>();
    data.users.forEach((u) => map.set(u.id, u.full_name));
    return (uid: number) => map.get(uid) || `User #${uid}`;
  }, [data.users]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);

  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  const messages = useMemo(
    () => data.team.messages.filter((m) => m.case_id === caseId && m.side === side),
    [data.team.messages, caseId, side],
  );
  const notes = useMemo(
    () => data.team.notes.filter((n) => n.case_id === caseId && n.side === side),
    [data.team.notes, caseId, side],
  );
  const tasks = useMemo(
    () => data.team.tasks.filter((t) => t.case_id === caseId && t.side === side),
    [data.team.tasks, caseId, side],
  );
  const invites = useMemo(
    () => data.team.invites.filter((i) => i.case_id === caseId && i.side === side),
    [data.team.invites, caseId, side],
  );

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim() || inviting) return;
    setInviting(true);
    try {
      await teamService.invite(caseId, inviteEmail.trim());
      setInviteEmail('');
      showToast('Invitation sent.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to send invitation.', 'error');
    } finally {
      setInviting(false);
    }
  }

  async function handleSendChat(e: FormEvent) {
    e.preventDefault();
    if (!chatText.trim() || sendingChat) return;
    setSendingChat(true);
    try {
      await teamService.sendMessage(caseId, chatText.trim());
      setChatText('');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSendingChat(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!noteText.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await teamService.addNote(caseId, noteText.trim());
      setNoteText('');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to save note.', 'error');
    } finally {
      setSavingNote(false);
    }
  }

  function toBackendDate(isoDate: string): string {
    const d = new Date(`${isoDate}T00:00:00`);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  async function handleAddTask(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim() || !taskDueDate || addingTask) return;
    const assigneeId = Number(taskAssignee) || teamIds[0] || me;
    setAddingTask(true);
    try {
      await teamService.addTask(caseId, assigneeId, taskTitle.trim(), toBackendDate(taskDueDate));
      setTaskTitle('');
      setTaskDueDate('');
      showToast('Task added.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to add task.', 'error');
    } finally {
      setAddingTask(false);
    }
  }

  async function handleToggleTask(taskId: number) {
    try {
      await teamService.toggleTask(taskId);
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to update task.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Team Workspace"
        title={c ? `${caseLabel(c)} · ${side || ''} Team` : 'Team Workspace'}
        subtitle="Side-isolated co-counsel chat, shared notes, and tasks (hidden from the other side and bench)."
        backTo={`/lawyer/cases/${caseId}`}
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardHeader title="Team Members" subtitle="Advocates on your side" />
            <ul className="space-y-2 text-sm">
              {teamIds.map((uid, idx) => (
                <li
                  key={uid}
                  className="flex items-center justify-between rounded-xl bg-ce-surface-subtle border border-ce-border px-3.5 py-2.5"
                >
                  <span className="font-semibold text-ce-navy">{userName(uid)}</span>
                  <Badge tone={idx === 0 ? 'mint' : 'neutral'}>
                    {idx === 0 ? 'Lead' : 'Co-counsel'}
                  </Badge>
                </li>
              ))}
            </ul>

            {isLead && (
              <form onSubmit={handleInvite} className="mt-4 pt-4 border-t border-ce-border space-y-2.5">
                <Input
                  label="Invite co-counsel"
                  type="email"
                  placeholder="advocate@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
                <Button type="submit" size="sm" fullWidth loading={inviting} leftIcon={<UserPlus className="h-4 w-4" />}>
                  Send invitation
                </Button>
              </form>
            )}

            {invites.length > 0 && (
              <div className="mt-4 pt-4 border-t border-ce-border space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-ce-muted">Invitations</p>
                {invites.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between text-xs">
                    <span className="text-ce-navy truncate">{inv.email}</span>
                    <Badge tone={inv.status === 'accepted' ? 'mint' : inv.status === 'declined' ? 'red' : 'amber'}>
                      {inv.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Team Notes"
              subtitle="Internal strategy notes"
              action={<StickyNote className="h-4 w-4 text-ce-teal" />}
            />
            <form onSubmit={handleAddNote} className="flex gap-2 mb-4">
              <div className="flex-1">
                <Input
                  placeholder="Add a team note..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
              </div>
              <Button type="submit" loading={savingNote}>
                Add
              </Button>
            </form>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {notes.length === 0 ? (
                <p className="text-xs text-ce-muted">No team notes yet.</p>
              ) : (
                notes.map((n) => (
                  <div key={n.id} className="rounded-xl bg-ce-surface-subtle border border-ce-border p-3 text-sm">
                    <p className="text-ce-navy">{n.text}</p>
                    <p className="text-[11px] text-ce-muted mt-1">
                      {userName(n.user_id)} · {formatTimestamp(n.created_at)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <Card>
            <CardHeader
              title="Team Chat"
              subtitle="Private discussion for your side"
              action={<MessageSquare className="h-4 w-4 text-ce-teal" />}
            />
            <div className="space-y-2.5 max-h-72 overflow-y-auto mb-4 pr-1">
              {messages.length === 0 ? (
                <p className="text-sm text-ce-muted">No messages yet. Start the conversation below.</p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3 text-sm border ${
                      m.user_id === me
                        ? 'bg-ce-mint/60 border-ce-mint-deep ml-8'
                        : 'bg-ce-surface-subtle border-ce-border mr-8'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-ce-muted mb-1">
                      <span className="font-bold text-ce-navy">{userName(m.user_id)}</span>
                      <span>{formatTimestamp(m.created_at)}</span>
                    </div>
                    <p className="text-ce-navy">{m.text}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendChat} className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder="Write a message to your team..."
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                />
              </div>
              <Button type="submit" loading={sendingChat} leftIcon={<Send className="h-4 w-4" />}>
                Send
              </Button>
            </form>
          </Card>

          <Card>
            <CardHeader
              title="Team Tasks"
              subtitle="Assign deadlines to team members"
              action={<CheckSquare className="h-4 w-4 text-ce-teal" />}
            />
            <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end mb-4">
              <div className="sm:col-span-5">
                <Input
                  label="Task"
                  placeholder="e.g. Prepare list of dates"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                />
              </div>
              <div className="sm:col-span-3">
                <Input
                  label="Due Date"
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Assignee"
                  value={taskAssignee || String(teamIds[0] || me)}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  options={teamIds.map((uid) => ({ label: userName(uid), value: String(uid) }))}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" fullWidth loading={addingTask}>
                  Add
                </Button>
              </div>
            </form>

            <div className="space-y-2">
              {tasks.length === 0 ? (
                <p className="text-sm text-ce-muted">No tasks assigned yet.</p>
              ) : (
                tasks.map((t) => (
                  <label
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-ce-border bg-ce-surface-subtle px-3.5 py-2.5 cursor-pointer hover:bg-ce-mint/30"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={t.done}
                        onChange={() => handleToggleTask(t.id)}
                        className="h-4 w-4 accent-ce-teal cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold ${t.done ? 'line-through text-ce-muted' : 'text-ce-navy'}`}>
                          {t.title}
                        </p>
                        <p className="text-xs text-ce-muted">
                          {userName(t.assignee_id)} · Due {t.due}
                        </p>
                      </div>
                    </div>
                    <Badge tone={t.done ? 'mint' : 'amber'}>{t.done ? 'Done' : 'Open'}</Badge>
                  </label>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
