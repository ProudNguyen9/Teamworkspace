import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Lock, User } from 'lucide-react'
import { useAuth } from '../../stores/auth'
import { ApiError } from '../../lib/api'
import { GoogleLoginButton } from './GoogleButton'
import { DNTU_LOGO_POINTS, type LogoPoint } from './mosaic/dntuLogoPoints'

// 16 ảnh chụp thực tế đa dạng về trường ĐH Công nghệ Đồng Nai (DNTU)
const DNTU_PHOTO_URLS = [
  "/images/dntu/campus.jpg",
  "/images/dntu/students.jpg",
  "/images/dntu/learning.jpg",
  "/assets/dntu-students.jpg",
  "/assets/dntu-laboratory.jpg",
  "/assets/dntu-engineering.jpg",
  "/assets/dntu-computer-lab.jpg",
  "/assets/dntu-signing.jpg",
  "/assets/news-aws-workshop.jpg",
  "/assets/news-fpt-hiring.jpg",
  "/assets/news-hackathon-stage.jpg",
  "/assets/news-lab-handover.jpg",
  "/assets/news-passport-cert.jpg",
  "/assets/news-partner-eval.jpg",
  "/assets/dntu-owl-mascot.jpg",
  "/assets/teams-hero-3d-showcase.png",
];

// Pre-render cached offscreen tile (tối ưu phần cứng GPU, bo góc sẵn)
function createCachedTile(img: HTMLImageElement, size = 96): HTMLCanvasElement {
  const offCanvas = document.createElement("canvas");
  offCanvas.width = size;
  offCanvas.height = size;
  const octx = offCanvas.getContext("2d");
  if (!octx) return offCanvas;

  // Bo góc mềm mại sẵn
  octx.beginPath();
  octx.roundRect(1, 1, size - 2, size - 2, 14);
  octx.clip();

  // Vẽ ảnh vuông phủ kín
  octx.drawImage(img, 0, 0, size, size);

  // Viền trắng bóng bẩy kiểu thẻ ảnh
  octx.lineWidth = 2.5;
  octx.strokeStyle = "rgba(255, 255, 255, 0.9)";
  octx.stroke();

  return offCanvas;
}

// Kích thước hạt "đậu" vào logo (px) — resize() tính lại theo mật độ điểm của logo
let LOGO_TILE_PX = 10.5;

class Particle {
  target: LogoPoint;
  imageIndex: number;
  tx: number = 0;
  ty: number = 0;
  color: string;
  sizeScale: number;
  x: number = 0;
  y: number = 0;
  initialSize: number = 80;
  currentSize: number = 80;
  vx: number = 0;
  vy: number = 0;
  delay: number = 0;
  age: number = 0;
  settled: boolean = false;
  frozen: boolean = false;
  rotation: number = 0;

  constructor(target: LogoPoint, imageIndex: number) {
    this.target = target;
    this.color = target.color;
    this.imageIndex = imageIndex;
    this.sizeScale = target.sizeScale ?? 1;
  }

  setTargetPosition(cx: number, cy: number, scale: number) {
    this.tx = cx + this.target.x * scale;
    this.ty = cy + this.target.y * scale;
  }

  reset(width: number, height: number, flightScaleFactor: number = 1) {
    // Kích thước ban đầu to bản (75px - 105px, nhân flightScale + sizeScale của hạt)
    this.initialSize =
      (75 + Math.random() * 30) * flightScaleFactor * this.sizeScale;
    this.currentSize = this.initialSize;

    // Bay vào từ 4 phía ngoài màn hình như hiệu ứng ban đầu (rộng, hoành tráng)
    const side = Math.floor(Math.random() * 4);
    const buffer = 80 + Math.random() * 200;

    if (side === 0) {
      this.x = Math.random() * width;
      this.y = -buffer;
    } else if (side === 1) {
      this.x = width + buffer;
      this.y = Math.random() * height;
    } else if (side === 2) {
      this.x = Math.random() * width;
      this.y = height + buffer;
    } else {
      this.x = -buffer;
      this.y = Math.random() * height;
    }

    this.vx = (Math.random() - 0.5) * 3;
    this.vy = (Math.random() - 0.5) * 3;
    this.delay = Math.floor(Math.random() * 60);
    this.age = 0;
    this.settled = false;
    this.rotation = (Math.random() - 0.5) * 0.6;
  }

  update(width: number, height: number) {
    if (this.settled) return;
    if (this.delay > 0) {
      this.delay--;
      return;
    }
    this.age++;

    const dx = this.tx - this.x;
    const dy = this.ty - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // GIA TỐC MƯỢT MÀ:
    // Ban đầu ở xa bay chậm rãi thong thả (0.024) để người xem ngắm rõ các bức ảnh DNTU
    // Càng vào gần đích: gia tốc tăng dần (lên 0.09) giúp hạt hút nhanh và dứt khoát vào logo
    const totalDistRef = Math.max(width, height) * 0.55;
    const progress = 1 - Math.min(1, Math.max(0, dist / totalDistRef));
    const dynamicEase = 0.024 + Math.pow(progress, 1.8) * 0.075;

    this.x += dx * dynamicEase;
    this.y += dy * dynamicEase;

    // Giữ kích thước lớn trong phần lớn chặng đường, chỉ co nhỏ khi gần chạm đích
    const ratio = Math.min(1, Math.max(0, dist / totalDistRef));
    const shrinkFactor = Math.pow(ratio, 2.8);
    const settledPx = LOGO_TILE_PX * this.sizeScale;
    this.currentSize =
      settledPx + (this.initialSize - settledPx) * shrinkFactor;

    this.rotation *= 0.94;

    if (dist < 1.2) {
      this.x = this.tx;
      this.y = this.ty;
      this.currentSize = LOGO_TILE_PX * this.sizeScale;
      this.rotation = 0;
      this.settled = true;
    }
  }

  // TỐI ƯU CỰC ĐẠI: Không chạy ctx.clip(), vẽ trực tiếp từ cached offscreen tile tương ứng với hạt đó
  draw(
    ctx: CanvasRenderingContext2D,
    cachedTiles: (HTMLCanvasElement | null)[],
    width: number,
    height: number
  ) {
    if (this.delay > 0) return;

    const renderX = this.x;
    const renderY = this.y;
    const s = this.currentSize;

    // Culling: bỏ qua hạt hoàn toàn nằm ngoài khung vẽ
    if (renderX < -s || renderX > width + s || renderY < -s || renderY > height + s) return;

    ctx.save();
    ctx.translate(renderX, renderY);
    if (Math.abs(this.rotation) > 0.01) {
      ctx.rotate(this.rotation);
    }

    // Lấy đúng ảnh riêng của hạt này từ kho ảnh 16 tấm đa dạng
    const tile = cachedTiles[this.imageIndex];
    if (tile) {
      ctx.drawImage(tile, -s / 2, -s / 2, s, s);

      // Khi hạt đã nhỏ (đậu vào logo): áp lớp tint màu nhận diện DNTU.
      // Hạt chữ (sizeScale < 1) tint đậm hơn để letterform rõ, ảnh chỉ còn làm texture
      if (s <= 16) {
        ctx.fillStyle = this.color;
        const tintBoost = this.sizeScale < 0.8 ? 2.2 : 1;
        ctx.globalAlpha = Math.min(0.85, ((16 - s) / 7.5) * 0.4 * tintBoost);
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.globalAlpha = 1.0;
      }
    } else {
      ctx.fillStyle = this.color;
      ctx.fillRect(-s / 2, -s / 2, s, s);
    }

    ctx.restore();
  }
}

export default function MosaicLoginPage() {
  const { login, loading } = useAuth()
  const nav = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const particlesRef = useRef<Particle[]>([]);
  const cachedTilesRef = useRef<(HTMLCanvasElement | null)[]>(new Array(DNTU_PHOTO_URLS.length).fill(null));
  const wakeUpAnimationRef = useRef<() => void>(() => { });

  // Preload & Pre-cache 16 DNTU images into specific array slots
  useEffect(() => {
    DNTU_PHOTO_URLS.forEach((url, i) => {
      const img = new Image();
      img.src = url;
      img.onload = () => {
        const tile = createCachedTile(img);
        cachedTilesRef.current[i] = tile;
        wakeUpAnimationRef.current();
      };
    });
  }, []);

  // Canvas Animation Engine (Tối ưu ngủ khi hoàn tất để 0% CPU/GPU)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    // Lớp cache 2D: các hạt đã "đậu" yên vị vào logo được vẽ 1 lần vào canvas ẩn,
    // mỗi frame sau chỉ cần ghép 1 ảnh thay vì vẽ lại cả 416 hạt (chống lag)
    const layerCanvas = document.createElement("canvas");
    const layerCtx = layerCanvas.getContext("2d", { alpha: true });

    let width = 0;
    let height = 0;
    // Chốt DPR tối đa 1.5: nét gần như tương đương trên màn thường,
    // giảm số pixel GPU xử lý mỗi frame so với DPR 2/3 của màn Retina
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let animationFrameId: number;
    let layerDirty = true;
    let hasFrozen = false;
    // Nhiều hạt (logo chi tiết) → co kích thước hạt bay lại để frame fly-in vẫn nhẹ
    let flightScale = 1;
    // Khoảng cách lưới của điểm logo (đơn vị logo) — quyết định kích thước hạt đậu
    let logoSpacingUnits = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);

      layerCanvas.width = canvas.width;
      layerCanvas.height = canvas.height;
      if (layerCtx) layerCtx.scale(dpr, dpr);

      // Logo chiếm ~88% chiều cao canvas — tự co giãn theo mọi kích thước màn hình
      const baseLogoH = height * 0.88;
      const scale = baseLogoH / 96;
      // Hạt đậu ~ bằng khoảng cách lưới (hơi chồng nhẹ) → hình đặc, không lỗ hổng
      LOGO_TILE_PX = logoSpacingUnits * scale * 1.02;
      const cx = width / 2;
      const cy = height / 2;

      particlesRef.current.forEach((p) => {
        p.setTargetPosition(cx, cy, scale);
        p.frozen = false;
        // Tái sinh từ rìa màn hình giống lần chạy đầu → resize không còn cảnh hạt
        // phân tán lộn xộn giữa khung
        p.reset(width, height, flightScale);
      });
      layerDirty = true;
      hasFrozen = false;
      wakeUp();
    };

    const initParticles = () => {
      const particles: Particle[] = [];

      DNTU_LOGO_POINTS.forEach((pt, idx) => {
        // Phân phối luân phiên 16 ảnh khác nhau cho 416 hạt
        const assignedImageIndex = idx % DNTU_PHOTO_URLS.length;
        const p = new Particle(pt, assignedImageIndex);
        particles.push(p);
      });

      particlesRef.current = particles;
      // Mật độ lưới từ bbox điểm logo → hạt đậu chồng nhẹ lên nhau (đặc ruột)
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const pt of DNTU_LOGO_POINTS) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      logoSpacingUnits = Math.sqrt(((maxX - minX) * (maxY - minY)) / particles.length);
      // Nhiều hạt (logo chi tiết) → co hạt bay xuống để fly-in vẫn mượt
      flightScale =
        particles.length > 2400 ? 0.36 : particles.length > 1800 ? 0.42 : particles.length > 680 ? 0.62 : 1;
      resize();

      particles.forEach((p) => p.reset(width, height, flightScale));
      wakeUp();
    };

    // Đánh thức vòng lặp render — an toàn tuyệt đối: loop ngủ thì khởi động lại,
    // loop đang chạy thì bỏ qua (không bao giờ tạo 2 vòng song song)
    let rafPending = false;
    const wakeUp = () => {
      if (rafPending) return;
      rafPending = true;
      animationFrameId = requestAnimationFrame(animate);
    };
    // Ảnh tile load xong → phải vẽ lại lớp cache (hạt đang giữ màu đặc sẽ thay bằng ảnh)
    wakeUpAnimationRef.current = () => {
      layerDirty = true;
      wakeUp();
    };

    initParticles();
    window.addEventListener("resize", resize);

    // Render loop thông minh: tự động ngủ khi tĩnh để không tốn CPU
    // (function declaration để hoisting — resize/initParticles có thể gọi wakeUp trước)
    function animate() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const particles = particlesRef.current;
      const cachedTiles = cachedTilesRef.current;
      let allSettled = true;

      // Cập nhật vật lý + phân loại: hạt đã đậu yên vị (settled) thì "đóng băng"
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.update(width, height);

        const freezable = p.settled;
        if (freezable !== p.frozen) {
          p.frozen = freezable;
          layerDirty = true;
        }

        if (!p.settled) {
          allSettled = false;
        }
      }

      // Chỉ vẽ lại lớp cache khi có hạt đổi trạng thái (đậu / resize / load ảnh xong)
      if (layerDirty && layerCtx) {
        layerCtx.clearRect(0, 0, width, height);
        hasFrozen = false;
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (p.frozen) {
            p.draw(layerCtx, cachedTiles, width, height);
            hasFrozen = true;
          }
        }
        layerDirty = false;
      }

      // Ghép lớp cache bằng đúng 1 lệnh drawImage thay vì vẽ hàng trăm hạt tĩnh
      if (hasFrozen) {
        ctx.drawImage(layerCanvas, 0, 0, width, height);
      }

      // Chỉ vẽ đè những hạt đang bay
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.frozen) {
          p.draw(ctx, cachedTiles, width, height);
        }
      }

      if (allSettled) {
        // Cho vòng lặp nghỉ ngơi khi mọi thứ đã tĩnh (0% CPU/GPU)
        rafPending = false;
        return;
      }

      animationFrameId = requestAnimationFrame(animate);
    }

    wakeUp();

    // Tab mất focus → trình duyệt dừng rAF giữa chừng; quay lại phải tự chạy tiếp
    // để hạt không bị "đơ" ở tư thế phân tán
    const handleVisibility = () => {
      if (!document.hidden) wakeUp();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", wakeUp);

    return () => {
      cancelAnimationFrame(animationFrameId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", wakeUp);
      window.removeEventListener("resize", resize);
    };
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await login(identifier.trim(), password)
      nav('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Đăng nhập thất bại, thử lại sau.')
    }
  }

  const inputCls = 'w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 text-sm font-medium text-slate-800 transition focus:border-[#AB1F24] focus:outline-none focus:ring-2 focus:ring-red-500/15'

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-white font-sans text-slate-800 antialiased md:h-dvh md:flex-row md:justify-center md:overflow-hidden">
      <div className="flex flex-1 items-center justify-center p-4 sm:p-6 md:h-full md:min-h-0 md:max-w-[560px]">
        <div className="flex w-full max-w-[440px] flex-col rounded-xl border border-slate-100 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-7 md:max-h-full md:overflow-y-auto [scrollbar-width:none]">
          <div className="mb-5">
            <div className="font-display text-lg font-bold leading-tight text-slate-800">DNTU TeamWorkspace</div>
            <div className="text-xs text-slate-500">Đại học Công nghệ Đồng Nai</div>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">Chào mừng trở lại</h1>
          <p className="mb-5 mt-1.5 text-sm leading-6 text-slate-500">Đăng nhập bằng email DNTU hoặc mã sinh viên để tiếp tục làm việc.</p>

          <form onSubmit={submit} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600" htmlFor="username">Email hoặc mã số sinh viên</label>
              <div className="relative">
                <User className="pointer-events-none absolute inset-y-0 left-0 my-auto ml-3 h-4 w-4 text-slate-400" />
                <input id="username" type="text" required autoFocus autoComplete="username" value={identifier}
                  onChange={e => { setIdentifier(e.target.value); setError('') }}
                  placeholder="ten@dntu.edu.vn hoặc MSSV" className={`${inputCls} pr-3.5`} />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-600" htmlFor="password">Mật khẩu</label>
                <Link to="/forgot-password" className="text-xs font-semibold text-[#AB1F24] hover:underline">Quên mật khẩu?</Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute inset-y-0 left-0 my-auto ml-3 h-4 w-4 text-slate-400" />
                <input id="password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  placeholder="Nhập mật khẩu" className={`${inputCls} pr-10`} />
                <button type="button" onClick={() => setShowPassword(v => !v)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 focus:outline-none"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error && <p className="text-xs font-medium text-red-700" role="alert">{error}</p>}
            <button type="submit" disabled={loading}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#AB1F24] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition duration-200 hover:bg-[#8E191E] hover:shadow disabled:opacity-70">
              <span>{loading ? 'Đang xác thực...' : 'Đăng nhập'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-3">
            <GoogleLoginButton />
            <p className="mt-2.5 text-center text-sm text-slate-500">
              Chưa có tài khoản?{' '}
              <Link to="/register" className="font-semibold text-[#AB1F24] hover:underline">Đăng ký ngay</Link>
            </p>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">© {new Date().getFullYear()} Đại học Công nghệ Đồng Nai</div>
        </div>
      </div>

      <div className="relative flex h-[380px] flex-1 select-none items-center justify-center p-4 sm:p-6 md:h-full md:min-h-0 md:max-w-[880px] lg:p-8">
        <canvas ref={canvasRef} className="h-full w-full" />
      </div>
    </div>
  )
}
