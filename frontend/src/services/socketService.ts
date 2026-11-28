import { io, Socket } from 'socket.io-client';
import { getAccessToken } from './api';

const SOCKET_URL: string =
    (import.meta as any).env?.VITE_SOCKET_URL ||
    ((import.meta as any).env?.VITE_API_URL
        ? (import.meta as any).env.VITE_API_URL.replace(/\/api\/v1\/?$/, '')
        : typeof window !== 'undefined'
        ? window.location.origin
        : 'http://localhost:5001');

let socket: Socket | null = null;

export const getSocket = (): Socket => {
    if (!socket || socket.disconnected) {
        socket = io(SOCKET_URL, {
            auth: (cb) => {
                cb({ token: getAccessToken() });
            },
            transports: ['websocket', 'polling'],
            withCredentials: true,
            autoConnect: true,
            reconnection: true,
            reconnectionAttempts: 10,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        });

        socket.on('connect_error', (err) => {
            console.warn('[Socket] Connection warning:', err.message);
        });
    }
    return socket;
};

export interface JobTrackingCallbacks {
    onUpdate?: (data: any) => void;
    onStop?: (data: any) => void;
    onError?: (error: string) => void;
}

export const subscribeToJobTracking = (
    jobId: string,
    { onUpdate, onStop, onError }: JobTrackingCallbacks
): (() => void) => {
    if (!jobId) return () => {};

    const client = getSocket();
    const handleUpdate = (data: any) => {
        if (data && (data.jobId === jobId || !data.jobId)) {
            if (onUpdate) onUpdate(data);
        }
    };

    const handleStop = (data: any) => {
        if (data && (data.jobId === jobId || !data.jobId)) {
            if (onStop) onStop(data);
        }
    };

    const joinRoom = () => {
        client.emit('join_job_tracking', { jobId }, (res: any) => {
            if (res && !res.success) {
                if (onError) onError(res.error || 'Failed to subscribe to tracking updates');
            }
        });
    };

    if (client.connected) {
        joinRoom();
    } else {
        client.once('connect', joinRoom);
    }

    client.on('job.tracking.updated', handleUpdate);
    client.on('job.tracking.stopped', handleStop);

    return () => {
        client.off('job.tracking.updated', handleUpdate);
        client.off('job.tracking.stopped', handleStop);
        if (client.connected) {
            client.emit('leave_job_tracking', { jobId });
        }
    };
};

export const disconnectSocket = (): void => {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
};

export default { getSocket, subscribeToJobTracking, disconnectSocket };
