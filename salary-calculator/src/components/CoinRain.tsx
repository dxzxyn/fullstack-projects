import { useEffect, useRef, useCallback } from 'react';

interface Coin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  life: number;
  maxLife: number;
  bounceCount: number;
}

interface CoinRainProps {
  trigger: number;
}

export default function CoinRain({ trigger }: CoinRainProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coinsRef = useRef<Coin[]>([]);
  const animationRef = useRef<number>(0);
  const lastTriggerRef = useRef<number>(0);

  const spawnCoins = useCallback((count: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    for (let i = 0; i < count; i++) {
      coinsRef.current.push({
        x: Math.random() * canvas.width,
        y: -30 - Math.random() * 50,
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 3 + 2,
        radius: Math.random() * 10 + 14,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.25,
        opacity: 1,
        life: 0,
        maxLife: 180 + Math.random() * 60,
        bounceCount: 0,
      });
    }
  }, []);

  useEffect(() => {
    if (trigger > 0 && trigger !== lastTriggerRef.current) {
      lastTriggerRef.current = trigger;
      spawnCoins(25);
    }
  }, [trigger, spawnCoins]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const gravity = 0.25;
    const friction = 0.75;
    const floorY = () => canvas.height + 40;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      coinsRef.current = coinsRef.current.filter((coin) => {
        coin.vy += gravity;
        coin.x += coin.vx;
        coin.y += coin.vy;
        coin.rotation += coin.rotationSpeed;
        coin.life++;

        if (coin.y + coin.radius > floorY() && coin.bounceCount < 3) {
          coin.y = floorY() - coin.radius;
          coin.vy *= -friction;
          coin.vx *= friction;
          coin.bounceCount++;
        }

        const lifeRatio = coin.life / coin.maxLife;
        coin.opacity = lifeRatio > 0.7 ? 1 - (lifeRatio - 0.7) / 0.3 : 1;

        ctx.save();
        ctx.translate(coin.x, coin.y);
        ctx.rotate(coin.rotation);
        ctx.globalAlpha = Math.max(0, coin.opacity);

        const coinGradient = ctx.createRadialGradient(
          -coin.radius * 0.3,
          -coin.radius * 0.3,
          0,
          0,
          0,
          coin.radius
        );
        coinGradient.addColorStop(0, '#FFF8DC');
        coinGradient.addColorStop(0.3, '#FFD700');
        coinGradient.addColorStop(0.7, '#D4AF37');
        coinGradient.addColorStop(1, '#B8860B');

        ctx.beginPath();
        ctx.arc(0, 0, coin.radius, 0, Math.PI * 2);
        ctx.fillStyle = coinGradient;
        ctx.fill();

        ctx.strokeStyle = '#F0E68C';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, coin.radius * 0.75, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 248, 220, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#8B4513';
        ctx.font = `bold ${coin.radius}px "Oswald", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('¥', 0, 2);

        ctx.restore();

        return coin.life < coin.maxLife && coin.opacity > 0;
      });

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationRef.current);
    };
  }, [spawnCoins]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-30"
      aria-hidden="true"
    />
  );
}
