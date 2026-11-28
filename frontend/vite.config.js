import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
    plugins: [
        react(),
        tailwindcss(),
    ],
    server: {
        port: 5173,
        host: true,
        proxy: {
            '/api': {
                target: 'http://localhost:5001',
                changeOrigin: true,
            },
            '/socket.io': {
                target: 'http://localhost:5001',
                changeOrigin: true,
                ws: true,
                configure: (proxy) => {
                    proxy.on('error', (err) => {
                        if (
                            err.code === 'ECONNRESET' ||
                            err.code === 'ECONNREFUSED' ||
                            err.message?.includes('socket hang up')
                        ) {
                            return;
                        }
                    });
                },
            },
        },
    },
})