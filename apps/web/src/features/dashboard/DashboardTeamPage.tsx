import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  inviteTeamMemberSchema,
  USER_ROLES,
  type InviteTeamMemberInput,
  type UserProfileDto,
  type UserRole,
} from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, UserPlus, Users, UserX } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { EmptyState, TableSkeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/hooks/useAuth';
import { apiClient } from '@/lib/api';

export function DashboardTeamPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);

  const canManageTeam = profile?.role === 'owner' || profile?.role === 'manager';

  const { data, isLoading } = useQuery({
    queryKey: ['org-team', search, roleFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '50' });
      if (search.trim()) params.set('search', search.trim());
      if (roleFilter) params.set('role', roleFilter);
      return apiClient.getList<UserProfileDto>(`/profiles/team?${params.toString()}`);
    },
  });

  const form = useForm<InviteTeamMemberInput>({
    resolver: zodResolver(inviteTeamMemberSchema),
    defaultValues: {
      email: '',
      full_name: '',
      role: 'agent',
      phone: '',
    },
  });

  const inviteMutation = useMutation({
    mutationFn: (values: InviteTeamMemberInput) =>
      apiClient.post('/profiles/team/invite', {
        ...values,
        phone: values.phone || null,
      }),
    onSuccess: async () => {
      setInviteOpen(false);
      form.reset();
      await queryClient.invalidateQueries({ queryKey: ['org-team'] });
      toast({ title: 'Invitation sent & profile provisioned', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Invite failed', description: err.message, variant: 'error' });
    },
  });

  const updateMemberMutation = useMutation({
    mutationFn: ({
      userId,
      role,
      is_active,
    }: {
      userId: string;
      role?: UserRole;
      is_active?: boolean;
    }) => apiClient.patch(`/profiles/team/${userId}`, { role, is_active }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-team'] });
      toast({ title: 'Member updated', variant: 'success' });
    },
    onError: (err) => {
      toast({ title: 'Update failed', description: err.message, variant: 'error' });
    },
  });

  const members = data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111318]">Team & Members</h1>
          <p className="text-sm text-[#6B7280]">
            RBAC-guarded organization directory, invitations, and role management.
          </p>
        </div>
        {canManageTeam && (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="h-4 w-4" />
            <span>Invite Member</span>
          </Button>
        )}
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9AA1AE]" />
            <Input
              className="pl-10"
              placeholder="Search name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="h-10 rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">All Roles</option>
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton />
        ) : members.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No members match filters"
              description="Invite agents, managers, or tenants into your organization."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEEF2] bg-[#FAFAFB] text-xs uppercase text-[#6B7280]">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F5]">
                {members.map((member) => {
                  const isSelf = member.id === profile?.id;
                  return (
                    <tr key={member.id} className="hover:bg-[#FAFAFB]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111318]">
                          {member.full_name || 'Pending Invite'}
                          {isSelf && (
                            <span className="ml-2 text-xs text-[#15803D]">(You)</span>
                          )}
                        </p>
                        <p className="text-xs text-[#6B7280]">{member.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#525866]">
                        {member.phone || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {canManageTeam && !isSelf ? (
                          <select
                            value={member.role}
                            onChange={(e) =>
                              updateMemberMutation.mutate({
                                userId: member.id,
                                role: e.target.value as UserRole,
                              })
                            }
                            className="h-8 rounded-full border border-[#E2E5EB] bg-white px-3 text-xs font-medium capitalize text-[#111318]"
                          >
                            {USER_ROLES.map((r) => (
                              <option
                                key={r}
                                value={r}
                                disabled={profile?.role === 'manager' && r === 'owner'}
                              >
                                {r}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge>{member.role}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={member.is_active ? 'success' : 'destructive'}>
                          {member.is_active ? 'active' : 'inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManageTeam && !isSelf && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateMemberMutation.mutate({
                                userId: member.id,
                                is_active: !member.is_active,
                              })
                            }
                          >
                            <UserX className="h-3.5 w-3.5" />
                            <span>{member.is_active ? 'Deactivate' : 'Reactivate'}</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Member">
        <form
          onSubmit={form.handleSubmit((values) => inviteMutation.mutate(values))}
          className="space-y-4"
        >
          <div className="space-y-1">
            <Label>Full Name</Label>
            <Input {...form.register('full_name')} placeholder="Alex Rivera" />
          </div>
          <div className="space-y-1">
            <Label>Email</Label>
            <Input type="email" {...form.register('email')} placeholder="alex@agency.com" />
          </div>
          <div className="space-y-1">
            <Label>Phone (optional)</Label>
            <Input {...form.register('phone')} placeholder="+1 555 0140" />
          </div>
          <div className="space-y-1">
            <Label>Role</Label>
            <select
              className="h-10 w-full rounded-xl border border-[#E2E5EB] bg-[#FAFAFB] px-3 text-sm text-[#111318]"
              {...form.register('role')}
            >
              {USER_ROLES.map((r) => (
                <option
                  key={r}
                  value={r}
                  disabled={profile?.role === 'manager' && r === 'owner'}
                >
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={inviteMutation.isPending}>
              {inviteMutation.isPending ? 'Inviting...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
