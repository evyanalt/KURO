import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react'
import type { AnimatedBackgroundConfig } from '../../lib/kuroTheme'
import './AnimatedBackground.css'

const Particles = lazy(() => import('../Particles'))
const Silk = lazy(() => import('../Silk'))
const GradientASCII = lazy(() => import('../GradientASCII'))
const ColorBends = lazy(() => import('../ColorBends'))
const Scanner = lazy(() => import('../Scanner'))
const SideRays = lazy(() => import('../SideRays'))
const AeroShards = lazy(() => import('../AeroShards'))
const Antigravity = lazy(() => import('../Antigravity'))
const CRTWarp = lazy(() => import('../CRTWarp'))
const Dither = lazy(() => import('../Dither'))
const FaultyTerminal = lazy(() => import('../FaultyTerminal'))
const LineWaves = lazy(() => import('../LineWaves'))
const NeonGlyphs = lazy(() => import('../NeonGlyphs'))
const ParticleRays = lazy(() => import('../ParticleRays'))
const Plasma = lazy(() => import('../Plasma'))
const PlasmaWave = lazy(() => import('../PlasmaWave'))
const Topography = lazy(() => import('../Topography'))
const AcidSquares = lazy(() => import('../AcidSquares'))
const Balatro = lazy(() => import('../Balatro'))
const DotGrid = lazy(() => import('../DotGrid'))
const FloatingLines = lazy(() => import('../FloatingLines'))
const FluxLines = lazy(() => import('../FluxLines'))
const Galaxy = lazy(() => import('../Galaxy'))
const GhostFibers = lazy(() => import('../GhostFibers'))
const GradientBlinds = lazy(() => import('../GradientBlinds'))
const Heatwave = lazy(() => import('../Heatwave'))
const Iridescence = lazy(() => import('../Iridescence'))
const LetterGlitch = lazy(() => import('../LetterGlitch'))
const LightTunnel = lazy(() => import('../LightTunnel'))
const Lightfall = lazy(() => import('../Lightfall'))
const LineSpiral = lazy(() => import('../LineSpiral'))
const LiquidChrome = lazy(() => import('../LiquidChrome'))
const MagnetLines = lazy(() => import('../MagnetLines'))
const MoltenMetal = lazy(() => import('../MoltenMetal'))
const PatternWaves = lazy(() => import('../PatternWaves'))
const SlicedWaves = lazy(() => import('../SlicedWaves'))

type BackgroundStyle = CSSProperties & {
  '--animated-background-intensity': number
  '--animated-background-opacity': number
  '--animated-background-primary': string
  '--animated-background-secondary': string
  '--animated-background-tertiary': string
}

interface AnimatedBackgroundProps {
  config: AnimatedBackgroundConfig
  paletteColors?: BackgroundPaletteColors
  lightMode?: boolean
  preview?: boolean
}

interface BackgroundPaletteColors {
  primary: string
  secondary: string
  tertiary: string
}

interface AnimatedEffectRendererProps {
  config: AnimatedBackgroundConfig
  paletteColors: BackgroundPaletteColors
  animated: boolean
  lightMode: boolean
}

function getEffectColors(config: AnimatedBackgroundConfig, paletteColors: BackgroundPaletteColors) {
  return [
    config.colors.primary ?? paletteColors.primary,
    config.colors.secondary ?? paletteColors.secondary,
    config.colors.tertiary ?? paletteColors.tertiary,
  ]
}

function ParticlesBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const [failed, setFailed] = useState(false)
  const colors = getEffectColors(config, paletteColors)

  if (!animated || failed) {
    return <div className="animated-background-particles-fallback" />
  }

  return (
    <Suspense fallback={<div className="animated-background-particles-fallback" />}>
      <Particles
        particleCount={200}
        particleSpread={10}
        speed={0.1 * config.speed}
        particleColors={colors}
        moveParticlesOnHover
        hoverEffect="parallax"
        particleBaseSize={100}
        pixelRatio={1}
        glow={config.intensity}
        twinkle={0.3}
        clickBurst={false}
        lightMode={lightMode}
        className="animated-background-particles-canvas"
        onInitError={() => setFailed(true)}
      />
    </Suspense>
  )
}

function SilkBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const [failed, setFailed] = useState(false)
  const staticFallback = <div className="animated-background-silk-fallback" />

  if (!animated || failed) return staticFallback

  return (
    <Suspense fallback={staticFallback}>
      <Silk
        speed={5 * config.speed}
        scale={1}
        color={config.colors.primary ?? paletteColors.primary}
        sheenColor={config.colors.secondary ?? paletteColors.secondary}
        noiseIntensity={1.5}
        rotation={0}
        sheen={config.intensity}
        depth={config.intensity}
        glow={0.45 * config.intensity}
        ripple={1}
        wave={1}
        mouseInteraction
        interactionStrength={1}
        clickRipple
        intro
        lightMode={lightMode}
        dpr={1}
        className="animated-background-silk-canvas"
        onInitError={() => setFailed(true)}
      />
    </Suspense>
  )
}

function GradientASCIIBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const [failed, setFailed] = useState(false)
  const staticFallback = <div className="animated-background-ascii-gradient-fallback" />

  if (!animated || failed) return staticFallback

  return (
    <Suspense fallback={staticFallback}>
      <GradientASCII
        shape="horizon"
        characters=" =+xX0S8#@"
        cellSize={18}
        density={0.8}
        colors={getEffectColors(config, paletteColors)}
        speed={0.8 * config.speed}
        glow={0.2 * config.intensity}
        lightMode={lightMode}
        dpr={1}
        mouseInteraction
        clickEffect="wave"
        intro
        className="animated-background-ascii-gradient-canvas"
        onInitError={() => setFailed(true)}
      />
    </Suspense>
  )
}

function ColorBendsBackground({ config, paletteColors, animated }: AnimatedEffectRendererProps) {
  const [failed, setFailed] = useState(false)
  const staticFallback = <div className="animated-background-color-bends-fallback" />

  if (!animated || failed) return staticFallback

  return (
    <Suspense fallback={staticFallback}>
      <ColorBends
        rotation={90}
        speed={0.2 * config.speed}
        colors={getEffectColors(config, paletteColors)}
        transparent
        scale={1}
        frequency={1}
        warpStrength={1}
        mouseInfluence={1}
        parallax={0.5}
        noise={0.15}
        iterations={1}
        intensity={1.5}
        bandWidth={6}
        className="animated-background-color-bends-canvas"
        onInitError={() => setFailed(true)}
      />
    </Suspense>
  )
}

function ScannerBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const [failed, setFailed] = useState(false)
  const staticFallback = <div className="animated-background-scanner-fallback" />
  const colors = getEffectColors(config, paletteColors)

  if (!animated || failed) return staticFallback

  return (
    <Suspense fallback={staticFallback}>
      <Scanner
        color1={colors[0]}
        color2={colors[1]}
        color3={colors[2]}
        speed={0.5 * config.speed}
        sweepSpeed={0.25 * config.speed}
        sweepWidth={1.6}
        trail={0.5}
        glow={0.6 * config.intensity}
        scanDirection="vertical"
        scanline
        scanlineIntensity={0.5}
        mouseInteraction
        clickEffect="ping"
        lightMode={lightMode}
        dpr={1}
        className="animated-background-scanner-canvas"
        onInitError={() => setFailed(true)}
      />
    </Suspense>
  )
}

function SideRaysBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const [failed, setFailed] = useState(false)
  const staticFallback = <div className="animated-background-side-rays-fallback" />

  if (!animated || failed) return staticFallback

  return (
    <Suspense fallback={staticFallback}>
      <SideRays
        rayColor1={config.colors.primary ?? paletteColors.primary}
        rayColor2={config.colors.secondary ?? paletteColors.secondary}
        origin="top-right"
        speed={2.5 * config.speed}
        intensity={2 * config.intensity}
        spread={2}
        density={5}
        followMouse
        mouseInfluence={0.5}
        lightMode={lightMode}
        opacity={1}
        maxDevicePixelRatio={1}
        className="animated-background-side-rays-canvas"
        onInitError={() => setFailed(true)}
      />
    </Suspense>
  )
}

function AeroShardsBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const [failed, setFailed] = useState(false)
  const fallback = <div className="animated-background-aero-shards-fallback" />
  if (!animated || failed) return fallback
  const colors = getEffectColors(config, paletteColors)
  return (
    <Suspense fallback={fallback}>
      <AeroShards shardColor={colors[0]} accentColor={colors[1]} backgroundColor="transparent"
        lightMode={lightMode} placement="full" material="glass" count={900}
        spread={1} twist={1} billow={1} speed={config.speed} scale={1}
        depthOfField={0.75} glow={config.intensity} grain={0.06} vignette={0.3}
        intro mouseInteraction mouseStrength={0.6} parallax={0.5}
        pulseOnClick holdToGather paused={false} dpr={1}
        className="animated-background-aero-shards-canvas" onError={() => setFailed(true)} />
    </Suspense>
  )
}

function AntigravityBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-antigravity-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <Antigravity colors={getEffectColors(config, paletteColors)} colorMode="flow"
        count={700} magnetRadius={18} ringRadius={16} particleSize={1}
        particleShape="capsule" fieldMode="repel" fieldStrength={10}
        waveAmplitude={1} waveCount={3} waveSpeed={0.4 * config.speed}
        rotationSpeed={0} pulseSpeed={3 * config.speed} ambient={0.12}
        autoAnimate interactive clickRipple clickBurst={false} intro
        lightMode={lightMode} opacity={config.intensity} maxDevicePixelRatio={1}
        className="animated-background-antigravity-canvas" />
    </Suspense>
  )
}

function CRTWarpBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-crt-warp-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <CRTWarp color={config.colors.primary ?? paletteColors.primary}
        backgroundColor="transparent" lightMode={lightMode} mask="aperture"
        speed={0.5 * config.speed} variation={0} waveAmplitude={0.3}
        waveFrequency={2.5} levels={3} columns={80} persistence={0.4}
        curvature={0.25} scanlineStrength={0.6} scanlineFrequency={200}
        maskStrength={0.3} bloom={1.5 * config.intensity} bloomRadius={1}
        noise={0.1} flicker={0.15} vignette={0.3} brightness={1}
        intro mouseReact mouseStrength={0.5} changeOnClick dpr={1} fps={60}
        paused={false} className="animated-background-crt-warp-canvas" />
    </Suspense>
  )
}

function DitherBackground({ config, paletteColors, animated }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-dither-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <Dither palette={getEffectColors(config, paletteColors)} ditherMode="bayer"
        waveSpeed={0.35 * config.speed} waveFrequency={3} waveAmplitude={0.35}
        pixelSize={3} scale={1} contrast={1.2} brightness={1}
        enableMouseInteraction mouseRadius={0.18} mouseEffect="ripple"
        mouseStrength={0.5} trail={0.4} clickRipple intro
        dpr={1} className="animated-background-dither-canvas" />
    </Suspense>
  )
}

function FaultyTerminalBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-faulty-terminal-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <FaultyTerminal tint={config.colors.primary ?? paletteColors.primary}
        scale={1.2} digitSize={1.2} timeScale={config.speed}
        pause={false} scanlineIntensity={0.6} glitchAmount={0.08}
        flickerAmount={0.12} noiseAmp={0.12} chromaticAberration={0.002}
        curvature={0.12} mouseReact mouseStrength={0.5} pageLoadAnimation
        brightness={1} glyphs="blocks" glow={0.6 * config.intensity}
        persistence={0.4} scramble={0.2} vignette={0.3} clickEffect="glitch"
        lightMode={lightMode} dpr={1}
        className="animated-background-faulty-terminal-canvas" />
    </Suspense>
  )
}

function LineWavesBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-line-waves-fallback" />
  if (!animated) return fallback
  const colors = getEffectColors(config, paletteColors)
  return (
    <Suspense fallback={fallback}>
      <LineWaves color1={colors[0]} color2={colors[1]} color3={colors[2]}
        speed={config.speed} lineCount={40} lineWidth={1} glow={config.intensity}
        brightness={1} highlight={0.5} warpIntensity={0.5} rotation={0}
        enableMouseInteraction mouseInfluence={0.5} clickRipple intro
        lightMode={lightMode} opacity={config.intensity} maxDevicePixelRatio={1}
        className="animated-background-line-waves-canvas" />
    </Suspense>
  )
}

function NeonGlyphsBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-neon-glyphs-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <NeonGlyphs colors={getEffectColors(config, paletteColors)}
        characters="KURO0123456789" cellSize={18} depth={8} sway={0.5}
        speed={config.speed} density={0.8} glow={1.5 * config.intensity}
        flicker={0.12} brightness={1} fade={0.25} aberration={0.002}
        opacity={config.intensity} intro mouseInteraction burstOnClick
        lightMode={lightMode} paused={false} dpr={1}
        className="animated-background-neon-glyphs-canvas" />
    </Suspense>
  )
}

function ParticleRaysBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-particle-rays-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <ParticleRays color={config.colors.primary ?? paletteColors.primary}
        particleColor={config.colors.secondary ?? paletteColors.secondary}
        intensity={config.intensity} spread={1} length={1} originX={0.5}
        rayCount={5} particleCount={220} particleSize={1} speed={config.speed}
        sparkle={0.5} hoverRadius={0.25} rippleStrength={0.5} rippleSpeed={1}
        intro introDuration={1.5} lightMode={lightMode}
        className="animated-background-particle-rays-canvas" />
    </Suspense>
  )
}

function PlasmaBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-plasma-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <Plasma color={config.colors.primary ?? paletteColors.primary}
        speed={config.speed} scale={1} twist={1} wave={1} softness={0.5}
        shine={0.7} brightness={1} grain={0.08} quality={1}
        mouseInteractive intro fade={1} opacity={config.intensity}
        lightMode={lightMode} paused={false} dpr={1}
        className="animated-background-plasma-canvas" />
    </Suspense>
  )
}

function PlasmaWaveBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-plasma-wave-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <PlasmaWave colors={getEffectColors(config, paletteColors)}
        speed={config.speed} bend1={1} bend2={1} thickness={0.5}
        focalLength={1.2} brightness={1} glow={1.2 * config.intensity}
        core={0.8} grain={0.08} quality={1} mouseInteraction intro
        fade={1} opacity={config.intensity} lightMode={lightMode}
        paused={false} dpr={1} className="animated-background-plasma-wave-canvas" />
    </Suspense>
  )
}

function TopographyBackground({ config, paletteColors, animated, lightMode }: AnimatedEffectRendererProps) {
  const fallback = <div className="animated-background-topography-fallback" />
  if (!animated) return fallback
  return (
    <Suspense fallback={fallback}>
      <Topography color={config.colors.primary ?? paletteColors.primary}
        lineCount={40} lineWidth={1} elevation={1} scale={1} detail={1}
        tilt={0.3} speed={config.speed} morph={0.5} glow={config.intensity}
        fog={0.3} brightness={1} opacity={config.intensity}
        mouseInteraction hoverEffect="lift" mouseRadius={0.18}
        mouseStrength={0.5} trail={0.4} parallax={0.5}
        clickEffect="pulse" markers="dots" intro lightMode={lightMode}
        dpr={1} className="animated-background-topography-canvas" />
    </Suspense>
  )
}

function MediumBackground({
  config,
  paletteColors,
  animated,
  lightMode,
  effect,
}: AnimatedEffectRendererProps & { effect: string }) {
  const fallback = <div className="animated-background-medium-fallback" />
  if (!animated) return fallback
  const colors = getEffectColors(config, paletteColors)
  return (
    <Suspense fallback={fallback}>
      {effect === 'acid-squares' ? (
        <AcidSquares color={colors[0]} accentColor={colors[1]} secondaryColor={colors[2]}
          tileSize={72} gap={8} speed={config.speed} gloss={0.6}
          brightness={1} lighting="split" intro mouseInteraction pulseOnClick />
      ) : effect === 'balatro' ? (
        <Balatro color1={colors[0]} color2={colors[1]} color3={colors[2]}
          speed={config.speed} scale={1} detail={1} lighting={0.5} swirl={1}
          pixelSize={2} mouseInteraction intro lightMode={lightMode}
          opacity={config.intensity} maxDevicePixelRatio={1} />
      ) : effect === 'dot-grid' ? (
        <DotGrid baseColor={colors[0]} activeColor={colors[1]} dotSize={5} gap={18}
          glow={config.intensity} opacity={config.intensity} intro mouseInteraction
          clickShock paused={false} dpr={1} />
      ) : effect === 'floating-lines' ? (
        <FloatingLines linesGradient={colors} lineCount={[24, 32, 24]}
          animationSpeed={config.speed} glow={config.intensity} brightness={1}
          interactive intro lightMode={lightMode} opacity={config.intensity} dpr={1} />
      ) : effect === 'flux-lines' ? (
        <FluxLines colors={colors} speed={config.speed} turbulence={0.8}
          fluidity={1} glow={config.intensity} opacity={config.intensity}
          mouseInteraction clickSwirl intro lightMode={lightMode} paused={false} dpr={1} />
      ) : effect === 'galaxy' ? (
        <Galaxy starColors={colors} speed={config.speed} starSpeed={1} density={1}
          glowIntensity={config.intensity} saturation={1} mouseInteraction
          clickWarp intro transparent lightMode={lightMode} opacity={config.intensity} dpr={1} />
      ) : effect === 'ghost-fibers' ? (
        <GhostFibers glowColor={colors[1]} lineColor={colors[0]} secondaryColor={colors[2]}
          speed={config.speed} glow={config.intensity} brightness={1}
          mouseInteraction intro lightMode={lightMode} dpr={1} />
      ) : effect === 'gradient-blinds' ? (
        <GradientBlinds gradientColors={colors} gradientSpeed={config.speed}
          glow={config.intensity} shine={0.8} dpr={1} paused={false} />
      ) : effect === 'heatwave' ? (
        <Heatwave colors={colors} speed={config.speed} heat={1}
          shimmer={1} fill={config.intensity} opacity={config.intensity}
          intro mouseInteraction clickWave paused={false} dpr={1} />
      ) : effect === 'iridescence' ? (
        <Iridescence color={colors[0]} speed={config.speed} amplitude={1}
          mouseReact scale={1} sheen={config.intensity} grain={0.08}
          opacity={config.intensity} paused={false} />
      ) : effect === 'letter-glitch' ? (
        <LetterGlitch glitchColors={colors} baseColor={colors[0]}
          speed={config.speed} glitchAmount={0.5} interactive
          clickEffect="tear" intro lightMode={lightMode} dpr={1} />
      ) : effect === 'light-tunnel' ? (
        <LightTunnel cableColor={colors[0]} pulseColor={colors[1]} tunnelColor={colors[2]}
          speed={config.speed} glow={config.intensity} opacity={config.intensity}
          mouseInteraction clickSurge intro lightMode={lightMode} dpr={1} />
      ) : effect === 'lightfall' ? (
        <Lightfall colors={colors} speed={config.speed} glow={config.intensity}
          opacity={config.intensity} mouseInteraction holdToWarp intro
          lightMode={lightMode} paused={false} dpr={1} />
      ) : effect === 'line-spiral' ? (
        <LineSpiral colors={colors} speed={config.speed} glow={config.intensity}
          opacity={config.intensity} intro mouseInteraction clickBurst
          lightMode={lightMode} paused={false} dpr={1} />
      ) : effect === 'liquid-chrome' ? (
        <LiquidChrome color={colors[0]} speed={config.speed}
          detail={1} thickness={1} depth={1} interactive intro
          lightMode={lightMode} maxDevicePixelRatio={1} />
      ) : effect === 'magnet-lines' ? (
        <MagnetLines lineColor={colors[0]} accentColor={colors[1]}
          lineWidth={1} lineHeight={18} mode="spiral" shape="line"
          radius={220} ripple={1} clickPulse intro />
      ) : effect === 'molten-metal' ? (
        <MoltenMetal colors={colors} coreColor={colors[2]}
          backgroundColor="transparent" lightMode={lightMode}
          speed={config.speed} glow={config.intensity} opacity={config.intensity}
          intro mouseInteraction />
      ) : effect === 'pattern-waves' ? (
        <PatternWaves preset="silk" color={colors[0]} backgroundColor="transparent"
          opacity={config.intensity} interactive intro paused={false} />
      ) : (
        <SlicedWaves color1={colors[0]} color2={colors[1]} color3={colors[2]}
          speed={config.speed} glow={config.intensity} brightness={1}
          mouseInteraction intro lightMode={lightMode} opacity={config.intensity} dpr={1} />
      )}
    </Suspense>
  )
}

function usePrefersReducedMotion(enabled: boolean) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => typeof window !== 'undefined'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    if (!enabled) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setPrefersReducedMotion(preference.matches)
    update()
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [enabled])

  return prefersReducedMotion
}

export function AnimatedBackground({
  config,
  paletteColors,
  lightMode = false,
  preview = false,
}: AnimatedBackgroundProps) {
  const prefersReducedMotion = usePrefersReducedMotion(config.enabled)
  if (!config.enabled || config.opacity <= 0 || config.intensity <= 0) return null
  const colors = paletteColors ?? {
    primary: '#6750A4',
    secondary: '#625B71',
    tertiary: '#7D5260',
  }

  const style: BackgroundStyle = {
    '--animated-background-intensity': config.intensity,
    '--animated-background-opacity': config.opacity,
    '--animated-background-primary': config.colors.primary ?? colors.primary,
    '--animated-background-secondary': config.colors.secondary ?? colors.secondary,
    '--animated-background-tertiary': config.colors.tertiary ?? colors.tertiary,
  }
  const animated = config.animationEnabled && !prefersReducedMotion
  const classes = [
    'animated-background-layer',
    preview ? 'animated-background-layer-preview' : '',
  ].filter(Boolean).join(' ')
  const rendererProps = { config, paletteColors: colors, animated, lightMode }

  return (
    <div className={classes} style={style} aria-hidden="true">
      {config.effect === 'particles' ? (
        <div className="animated-background-effect animated-background-effect-particles">
          <ParticlesBackground {...rendererProps} />
        </div>
      ) : config.effect === 'silk' ? (
        <div className="animated-background-effect animated-background-effect-silk">
          <SilkBackground {...rendererProps} />
        </div>
      ) : config.effect === 'ascii-gradient' ? (
        <div className="animated-background-effect animated-background-effect-ascii-gradient">
          <GradientASCIIBackground {...rendererProps} />
        </div>
      ) : config.effect === 'color-bends' ? (
        <div className="animated-background-effect animated-background-effect-color-bends">
          <ColorBendsBackground {...rendererProps} />
        </div>
      ) : config.effect === 'scanner' ? (
        <div className="animated-background-effect animated-background-effect-scanner">
          <ScannerBackground {...rendererProps} />
        </div>
      ) : config.effect === 'side-rays' ? (
        <div className="animated-background-effect animated-background-effect-side-rays">
          <SideRaysBackground {...rendererProps} />
        </div>
      ) : config.effect === 'aero-shards' ? (
        <div className="animated-background-effect"><AeroShardsBackground {...rendererProps} /></div>
      ) : config.effect === 'antigravity' ? (
        <div className="animated-background-effect"><AntigravityBackground {...rendererProps} /></div>
      ) : config.effect === 'crt-warp' ? (
        <div className="animated-background-effect"><CRTWarpBackground {...rendererProps} /></div>
      ) : config.effect === 'dither' ? (
        <div className="animated-background-effect"><DitherBackground {...rendererProps} /></div>
      ) : config.effect === 'faulty-terminal' ? (
        <div className="animated-background-effect"><FaultyTerminalBackground {...rendererProps} /></div>
      ) : config.effect === 'line-waves' ? (
        <div className="animated-background-effect"><LineWavesBackground {...rendererProps} /></div>
      ) : config.effect === 'neon-glyphs' ? (
        <div className="animated-background-effect"><NeonGlyphsBackground {...rendererProps} /></div>
      ) : config.effect === 'particle-rays' ? (
        <div className="animated-background-effect"><ParticleRaysBackground {...rendererProps} /></div>
      ) : config.effect === 'plasma' ? (
        <div className="animated-background-effect"><PlasmaBackground {...rendererProps} /></div>
      ) : config.effect === 'plasma-wave' ? (
        <div className="animated-background-effect"><PlasmaWaveBackground {...rendererProps} /></div>
      ) : config.effect === 'topography' ? (
        <div className="animated-background-effect"><TopographyBackground {...rendererProps} /></div>
      ) : (
        <div className="animated-background-effect"><MediumBackground {...rendererProps} effect={config.effect} /></div>
      )}
    </div>
  )
}
