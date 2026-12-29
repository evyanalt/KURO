import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react'
import type { AnimatedBackgroundConfig } from '../../lib/kuroTheme'
import './AnimatedBackground.css'

const Particles = lazy(() => import('../Particles'))
const Silk = lazy(() => import('../Silk'))
const GradientASCII = lazy(() => import('../GradientASCII'))
const ColorBends = lazy(() => import('../ColorBends'))
const Scanner = lazy(() => import('../Scanner'))
const SideRays = lazy(() => import('../SideRays'))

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
      ) : (
        <div className="animated-background-effect animated-background-effect-side-rays">
          <SideRaysBackground {...rendererProps} />
        </div>
      )}
    </div>
  )
}
