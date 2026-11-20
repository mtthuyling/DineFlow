import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Plugin đồng bộ dữ liệu thời gian thực giữa các laptop trong cùng mạng LAN
function lanSyncPlugin(): Plugin {
  return {
    name: 'lan-realtime-sync',
    configureServer(server) {
      server.ws.on('dineflow:sync', (data: any) => {
        // Broadcast tới tất cả client đang kết nối (các laptop khác)
        server.ws.send('dineflow:sync', data)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), lanSyncPlugin()],
  server: {
    host: true, // Mở mạng LAN 0.0.0.0 để 3 laptop có thể truy cập qua IP
    port: 5173,
  },
})
