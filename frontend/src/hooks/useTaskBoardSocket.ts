import { useEffect, useRef } from 'react';

interface SocketEvent {
  type: 'connected' | 'tasks_updated' | 'projects_updated';
  action?: string;
  message?: string;
}

export function useTaskBoardSocket(
  token: string | null,
  handlers: {
    onTasksUpdated?: () => void;
    onProjectsUpdated?: () => void;
  }
) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!token || token.startsWith('mock_jwt_token_')) return;

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closedByUser = false;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
      ws = new WebSocket(url);

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as SocketEvent;
          if (data.type === 'tasks_updated') {
            handlersRef.current.onTasksUpdated?.();
          } else if (data.type === 'projects_updated') {
            handlersRef.current.onProjectsUpdated?.();
          }
        } catch {
          // ignore malformed event
        }
      };

      ws.onclose = () => {
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      } else if (ws && ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    };
  }, [token]);
}
