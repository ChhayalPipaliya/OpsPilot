type ToastType = 'success' | 'error' | 'info';

export const toast = {
    success: (msg: string): void => {
        showToast(msg, 'success');
    },
    error: (msg: string): void => {
        showToast(msg, 'error');
    },
    info: (msg: string): void => {
        showToast(msg, 'info');
    },
};

function showToast(message: string, type: ToastType = 'info'): void {
    if (typeof document === 'undefined') return;

    let container = document.getElementById('opspilot-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'opspilot-toast-container';
        container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
        document.body.appendChild(container);
    }

    const toastEl = document.createElement('div');
    const bg = type === 'success' ? '#065f46' : type === 'error' ? '#991b1b' : '#1e1b4b';
    const border = type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#6366f1';
    const text = type === 'success' ? '#6ee7b7' : type === 'error' ? '#fca5a5' : '#c7d2fe';
    toastEl.style.cssText = `background:${bg}; color:${text}; border:1px solid ${border}; padding: 10px 16px; border-radius:8px; font-size:13px; font-family:sans-serif; box-shadow:0 10px 25px rgba(0,0,0,0.5); opacity:0; transform:translateY(10px); transition:all 0.25s ease; pointer-events:auto; max-width:340px;`;
    toastEl.textContent = message;

    container.appendChild(toastEl);

    requestAnimationFrame(() => {
        toastEl.style.opacity = '1';
        toastEl.style.transform = 'translateY(0)';
    });

    setTimeout(() => {
        toastEl.style.opacity = '0';
        toastEl.style.transform = 'translateY(10px)';
        setTimeout(() => toastEl.remove(), 300);
    }, 3500);
}

export default toast;
