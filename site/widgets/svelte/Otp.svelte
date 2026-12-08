<script lang="ts">
  import { smartState } from "@smart-state/svelte";
  import { OTP_TTL, left, newCode, otpOptions, ring, type Otp } from "@/widgets/shared";

  const otp = smartState<Otp>(null, otpOptions);
  let now = $state(Date.now());
  $effect(() => {
    const timer = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(timer);
  });
  const status = $derived(otp.current ? left(now) : { share: 0, seconds: 0 });
  const geometry = $derived(ring(status.share));
</script>

<div class="otp" data-live={otp.current ? "" : undefined}>
  <div class="otp-ring">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle class="otp-track" cx="50" cy="50" r="44" />
      <circle class="otp-left" cx="50" cy="50" r="44" stroke-dasharray={geometry.c} stroke-dashoffset={geometry.offset} />
    </svg>
    <div class="otp-center">
      <code class="otp-code">{otp.current ? otp.current.code : "––––––"}</code>
      <span class="otp-s">{otp.current ? `${status.seconds}s left` : "no code"}</span>
    </div>
  </div>
  <div class="otp-side">
    <p class="otp-say" aria-live="polite">
      {otp.current ? "Valid for every tab until the ring runs out. Then it is gone, from memory and from storage." : `Codes last ${OTP_TTL / 1000} seconds.`}
    </p>
    <div class="otp-btns">
      <button type="button" class="btn primary" onclick={() => (otp.current = newCode())}>{otp.current ? "New code" : "Send me a code"}</button>
      <button type="button" class="btn ghost" onclick={otp.clear} disabled={!otp.current}>Clear</button>
    </div>
  </div>
</div>
