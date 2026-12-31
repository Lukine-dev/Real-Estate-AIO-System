import { useState } from 'react';
import type { NotificationDto } from '@real-estate/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Bell, Check, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/modal';
import { EmptyState } from '@/components/ui/skeleton';
import { apiClient } from '@/lib/api';
import { formatDate } from '@/lib/utils';

export function NotificationBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['in-app-notifications'],
    queryFn: async () => apiClient.getList<NotificationDto>('/notifications'),
    refetchInterval: 30_000,
  });

  const notifications = data?.data ?? [];
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/notifications/${id}/read`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['in-app-notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiClient.post('/notifications/read-all'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['in-app-notifications'] });
    },
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#ECEEF2] bg-[#FAF9F6] text-[#0A0A0A] transition-colors hover:border-[#C6A255]"
        aria-label="In-app notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C6A255] px-1 text-[10px] font-bold text-[#0A0A0A]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        description={
          unreadCount > 0
            ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
            : 'All caught up'
        }
      >
        <div className="space-y-4">
          {unreadCount > 0 && (
            <div className="flex justify-end border-b border-[#0A0A0A]/10 pb-3">
              <Button
                size="sm"
                variant="outline"
                disabled={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
              >
                <CheckCheck className="h-3.5 w-3.5 text-[#C6A255]" />
                <span>Mark all read</span>
              </Button>
            </div>
          )}

          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-5 w-5" />}
              title="No notifications yet"
              description="Lead captures, deal stage checklists, lease renewals, and viewing bookings will appear here."
            />
          ) : (
            <div className="divide-y divide-[#0A0A0A]/10">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={`py-3.5 transition-colors ${
                    item.is_read ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        {!item.is_read && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#C6A255]" />
                        )}
                        <p className="font-display text-sm font-semibold text-[#0A0A0A]">
                          {item.title}
                        </p>
                      </div>
                      <p className="text-xs leading-relaxed text-[#525252]">{item.message}</p>
                      <p className="text-[11px] text-[#8C8C8C]">{formatDate(item.created_at)}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(item.id)}
                          className="rounded-full border border-[#0A0A0A]/15 p-1.5 text-[#0A0A0A] hover:border-[#C6A255]"
                          title="Mark read"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                      )}
                      {item.link_path && (
                        <Link
                          to={item.link_path}
                          onClick={() => {
                            if (!item.is_read) markReadMutation.mutate(item.id);
                            setOpen(false);
                          }}
                          className="rounded-full border border-[#0A0A0A]/15 p-1.5 text-[#0A0A0A] hover:border-[#C6A255] hover:text-[#B8933F]"
                          title="Open view"
                        >
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Drawer>
    </>
  );
}
