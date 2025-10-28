import { useEffect, useRef, useState } from 'react';

export default function NewtonsCradle() {
  const canvasRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [draggedBall, setDraggedBall] = useState(null);

  const ballsRef = useRef([]);
  const audioContextRef = useRef(null);

  const ballCount = 5;
  const gravity = 0.5;
  const elasticity = 1.0;
  const ballRadius = 25;
  const stringLength = 200;
  const spacing = 55;

  useEffect(() => {
    // Initialize audio context
    if (soundEnabled && !audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
  }, [soundEnabled]);

  const playCollisionSound = (velocity) => {
    if (!soundEnabled || !audioContextRef.current) return;
    
    const audioContext = audioContextRef.current;
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    const volume = Math.min(Math.abs(velocity) * 0.3, 0.5);
    const frequency = 200 + Math.abs(velocity) * 50;
    
    oscillator.frequency.value = frequency;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.1);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const centerX = canvas.width / 2;
    const pivotY = 50;

    // Initialize balls
    const initBalls = () => {
      const balls = [];
      const totalWidth = (ballCount - 1) * spacing;
      const startX = centerX - totalWidth / 2;

      for (let i = 0; i < ballCount; i++) {
        balls.push({
          angle: 0,
          angleVelocity: 0,
          angleAcceleration: 0,
          x: startX + i * spacing,
          pivotX: startX + i * spacing,
          pivotY: pivotY,
          isDragging: false
        });
      }
      return balls;
    };

    ballsRef.current = initBalls();

    // Mouse event handlers
    const getMousePos = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    };

    const handleMouseDown = (e) => {
      const pos = getMousePos(e);
      ballsRef.current.forEach((ball, index) => {
        const ballX = ball.pivotX + Math.sin(ball.angle) * stringLength;
        const ballY = ball.pivotY + Math.cos(ball.angle) * stringLength;
        const distance = Math.sqrt((pos.x - ballX) ** 2 + (pos.y - ballY) ** 2);
        
        if (distance < ballRadius) {
          ball.isDragging = true;
          setDraggedBall(index);
        }
      });
    };

    const handleMouseMove = (e) => {
      const pos = getMousePos(e);
      ballsRef.current.forEach(ball => {
        if (ball.isDragging) {
          const dx = pos.x - ball.pivotX;
          const dy = pos.y - ball.pivotY;
          ball.angle = Math.atan2(dx, dy);
          ball.angleVelocity = 0;
        }
      });
    };

    const handleMouseUp = () => {
      ballsRef.current.forEach(ball => {
        ball.isDragging = false;
      });
      setDraggedBall(null);
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mouseleave', handleMouseUp);

    // Animation loop
    let animationFrameId;
    
    const animate = () => {
      if (!isPaused) {
        // Physics update
        ballsRef.current.forEach((ball, index) => {
          if (!ball.isDragging) {
            // Apply gravity
            ball.angleAcceleration = (-gravity / stringLength) * Math.sin(ball.angle);
            ball.angleVelocity += ball.angleAcceleration * elasticity;
            ball.angle += ball.angleVelocity;
          }
        });

        // Newton's Cradle collision detection
        // Count moving balls from each side
        let leftMovingCount = 0;
        let rightMovingCount = 0;
        
        // Count balls moving from left (positive velocity, coming from left side)
        for (let i = 0; i < ballsRef.current.length; i++) {
          if (ballsRef.current[i].angleVelocity > 0.01 && ballsRef.current[i].angle > -0.01) {
            leftMovingCount++;
          } else {
            break;
          }
        }
        
        // Count balls moving from right (negative velocity, coming from right side)
        for (let i = ballsRef.current.length - 1; i >= 0; i--) {
          if (ballsRef.current[i].angleVelocity < -0.01 && ballsRef.current[i].angle < 0.01) {
            rightMovingCount++;
          } else {
            break;
          }
        }
        
        // Check if any ball from left is hitting the stationary group
        if (leftMovingCount > 0) {
          const firstMoving = ballsRef.current[leftMovingCount - 1];
          const firstStationary = ballsRef.current[leftMovingCount];
          
          if (firstStationary && Math.abs(firstStationary.angle) < 0.01) {
            const x1 = firstMoving.pivotX + Math.sin(firstMoving.angle) * stringLength;
            const x2 = firstStationary.pivotX + Math.sin(firstStationary.angle) * stringLength;
            const distance = Math.abs(x2 - x1);
            
            if (distance < ballRadius * 2.1) {
              // Transfer momentum to the same number of balls on the right
              const avgVelocity = ballsRef.current.slice(0, leftMovingCount).reduce((sum, b) => sum + b.angleVelocity, 0) / leftMovingCount;
              
              for (let i = 0; i < leftMovingCount; i++) {
                ballsRef.current[i].angleVelocity = 0;
                ballsRef.current[i].angle = 0;
              }
              
              for (let i = 0; i < leftMovingCount && (ballsRef.current.length - 1 - i) >= 0; i++) {
                ballsRef.current[ballsRef.current.length - 1 - i].angleVelocity = avgVelocity;
              }
              
              playCollisionSound(Math.abs(avgVelocity));
            }
          }
        }
        
        // Check if any ball from right is hitting the stationary group
        if (rightMovingCount > 0) {
          const firstMoving = ballsRef.current[ballsRef.current.length - rightMovingCount];
          const firstStationary = ballsRef.current[ballsRef.current.length - rightMovingCount - 1];
          
          if (firstStationary && Math.abs(firstStationary.angle) < 0.01) {
            const x1 = firstMoving.pivotX + Math.sin(firstMoving.angle) * stringLength;
            const x2 = firstStationary.pivotX + Math.sin(firstStationary.angle) * stringLength;
            const distance = Math.abs(x2 - x1);
            
            if (distance < ballRadius * 2.1) {
              // Transfer momentum to the same number of balls on the left
              const avgVelocity = ballsRef.current.slice(-rightMovingCount).reduce((sum, b) => sum + b.angleVelocity, 0) / rightMovingCount;
              
              for (let i = 0; i < rightMovingCount; i++) {
                ballsRef.current[ballsRef.current.length - 1 - i].angleVelocity = 0;
                ballsRef.current[ballsRef.current.length - 1 - i].angle = 0;
              }
              
              for (let i = 0; i < rightMovingCount; i++) {
                ballsRef.current[i].angleVelocity = avgVelocity;
              }
              
              playCollisionSound(Math.abs(avgVelocity));
            }
          }
        }
      }

      // Draw
      ctx.fillStyle = '#121831';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw frame/stand
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      
      // Top bar
      ctx.beginPath();
      ctx.moveTo(50, pivotY);
      ctx.lineTo(canvas.width - 50, pivotY);
      ctx.stroke();

      // Side supports
      ctx.beginPath();
      ctx.moveTo(50, pivotY);
      ctx.lineTo(50, 20);
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(canvas.width - 50, pivotY);
      ctx.lineTo(canvas.width - 50, 20);
      ctx.stroke();

      // Draw strings and balls
      ballsRef.current.forEach((ball, index) => {
        const x = ball.pivotX + Math.sin(ball.angle) * stringLength;
        const y = ball.pivotY + Math.cos(ball.angle) * stringLength;

        // Draw string
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ball.pivotX, ball.pivotY);
        ctx.lineTo(x, y);
        ctx.stroke();

        // Draw ball
        const gradient = ctx.createRadialGradient(x - 8, y - 8, 5, x, y, ballRadius);
        
        if (ball.isDragging) {
          gradient.addColorStop(0, '#fbbf24');
          gradient.addColorStop(1, '#f59e0b');
        } else {
          gradient.addColorStop(0, '#e2e8f0');
          gradient.addColorStop(0.7, '#94a3b8');
          gradient.addColorStop(1, '#475569');
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, ballRadius, 0, Math.PI * 2);
        ctx.fill();

        // Ball highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.beginPath();
        ctx.arc(x - 8, y - 8, 8, 0, Math.PI * 2);
        ctx.fill();

        // Ball shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.beginPath();
        ctx.ellipse(x, canvas.height - 30, ballRadius * 0.8, ballRadius * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      canvas.removeEventListener('mousedown', handleMouseDown);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('mouseleave', handleMouseUp);
    };
  }, [isPaused, soundEnabled]);


 

  return (
    <div className="min-h-screen bg-[#121831] flex items-center justify-center p-4">
      <div className="bg-[#121831] rounded-2xl p-8 max-w-4xl w-full ">
        <div className="mb-6 text-center">
          <h1 className="text-6xl font-bold text-white mb-2 animate-vibrate">
            Newton's Cradle
          </h1>
          <p className="text-white/40 text-lg">
            Drag the balls to unleash the rhythm of physics
          </p>
        </div>

        <div className="mb-6 flex justify-center">
          <canvas
            ref={canvasRef}
            width={700}
            height={400}
            className=" rounded-xl  cursor-grab active:cursor-grabbing"
          />
        </div>

        
      </div>

      <style jsx>{`
        @keyframes vibrate {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-2px); }
          20%, 40%, 60%, 80% { transform: translateX(2px); }
        }
        .animate-vibrate {
          animation: vibrate 2s infinite;
        }
      `}</style>
    </div>
  );
}