import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('找不到 #root 容器');

// 游戏引擎持有 WebGL / WebAudio 等命令式资源，不使用 StrictMode 的双次挂载。
createRoot(container).render(<App />);
