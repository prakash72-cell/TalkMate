import { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent } from 'livekit-client';
import { Mic, MicOff, PhoneOff, ShieldAlert, Ban } from 'lucide-react';
import { getAuthHeader } from '../firebase';
import type { VoiceCallRecord } from '../types';
import { formatDuration } from '../utils/talkmateLogic';
import { blockUser, updateVoiceCallStatus } from '../services/firestoreService';

interface VoiceCallViewProps {
  uid: string;
  callRecord: VoiceCallRecord | null;
  partnerAlias: string;
  onExit: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function VoiceCallView({
  uid,
  callRecord,
  partnerAlias,
  onExit,
  onNotify,
}: VoiceCallViewProps) {
  const [muted, setMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [connectionState, setConnectionState] = useState<
    'initializing' | 'setup_required' | 'connecting' | 'connected' | 'ended' | 'error'
  >('initializing');
  const [statusMessage, setStatusMessage] = useState('Preparing secure voice session...');
  const [missingVars, setMissingVars] = useState<string[]>([]);
  const roomRef = useRef<Room | null>(null);

  const isCaller = callRecord?.callerUid === uid;
  const partnerUid =
    callRecord?.participantIds.find((id) => id !== uid) || '';

  useEffect(() => {
    let cancelled = false;
    if (!callRecord) {
      setConnectionState('ended');
      return;
    }

    if (callRecord.callStatus === 'setup_required') {
      setConnectionState('setup_required');
      setMissingVars(['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET']);
      setStatusMessage(
        'LiveKit credentials are not configured yet. Real WebRTC audio calling is wired and waiting for environment secrets.',
      );
      return;
    }

    if (callRecord.callStatus === 'declined' || callRecord.callStatus === 'ended') {
      setConnectionState('ended');
      setStatusMessage(
        callRecord.callStatus === 'declined' ? 'Call declined.' : 'Call ended.',
      );
      return;
    }

    if (callRecord.callStatus === 'ringing' && !isCaller) {
      setConnectionState('initializing');
      setStatusMessage(`Incoming audio call from ${partnerAlias}`);
      return;
    }

    async function connectLiveKit() {
      if (!callRecord || callRecord.callStatus !== 'accepted') {
        setStatusMessage(`Calling ${partnerAlias}... waiting for acceptance.`);
        return;
      }
      setConnectionState('connecting');
      setStatusMessage('Requesting temporary LiveKit room token...');
      try {
        const headers = await getAuthHeader();
        const res = await fetch('/api/voice/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            conversationId: callRecord.conversationId,
            alias: 'TalkMate Member',
          }),
        });
        const data = (await res.json()) as {
          setupRequired?: boolean;
          missingVars?: string[];
          message?: string;
          url?: string;
          token?: string;
          error?: string;
        };

        if (cancelled) return;
        if (data.setupRequired) {
          setConnectionState('setup_required');
          setMissingVars(data.missingVars || ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET']);
          setStatusMessage(data.message || 'LiveKit setup is required.');
          return;
        }
        if (!res.ok || !data.url || !data.token) {
          setConnectionState('error');
          setStatusMessage(data.error || 'Could not obtain voice token.');
          return;
        }

        const room = new Room({ adaptiveStream: true });
        roomRef.current = room;
        room.on(RoomEvent.Disconnected, () => {
          if (!cancelled) {
            setConnectionState('ended');
            setStatusMessage('Disconnected from voice room.');
          }
        });
        await room.connect(data.url, data.token);
        await room.localParticipant.setMicrophoneEnabled(true);
        if (!cancelled) {
          setConnectionState('connected');
          setStatusMessage('Voice call connected · Audio only');
        }
      } catch (err) {
        if (!cancelled) {
          setConnectionState('error');
          setStatusMessage(
            err instanceof Error ? err.message : 'Unable to establish audio connection.',
          );
        }
      }
    }

    connectLiveKit();

    return () => {
      cancelled = true;
      if (roomRef.current) {
        roomRef.current.disconnect();
        roomRef.current = null;
      }
    };
  }, [callRecord, isCaller, partnerAlias]);

  useEffect(() => {
    if (connectionState !== 'connected') return;
    const t = window.setInterval(() => setDuration((d) => d + 1), 1000);
    return () => window.clearInterval(t);
  }, [connectionState]);

  async function handleToggleMute() {
    const next = !muted;
    setMuted(next);
    try {
      await roomRef.current?.localParticipant.setMicrophoneEnabled(!next);
    } catch {
      onNotify('error', 'Could not update microphone state.');
    }
  }

  async function handleAccept() {
    if (!callRecord) return;
    await updateVoiceCallStatus(callRecord.callId, 'accepted');
  }

  async function handleDecline() {
    if (!callRecord) return;
    await updateVoiceCallStatus(callRecord.callId, 'declined');
    onExit();
  }

  async function handleEndCall() {
    if (roomRef.current) {
      roomRef.current.disconnect();
      roomRef.current = null;
    }
    if (callRecord && callRecord.callStatus !== 'setup_required' && callRecord.callStatus !== 'ended') {
      await updateVoiceCallStatus(callRecord.callId, 'ended').catch(() => {});
    }
    onExit();
  }

  async function handleBlockAndLeave() {
    if (partnerUid && callRecord) {
      await blockUser({
        blockerUid: uid,
        blockedUid: partnerUid,
        blockedAlias: partnerAlias,
        conversationId: callRecord.conversationId,
      });
      onNotify('success', `${partnerAlias} blocked.`);
    }
    await handleEndCall();
  }

  return (
    <div className="flex-1 min-h-[100dvh] bg-gradient-to-b from-[#4932B8] via-[#7257E8] to-[#23194D] text-white flex flex-col items-center justify-between px-6 py-10">
      <div className="w-full max-w-md flex items-center justify-between text-xs text-white/80">
        <span>Audio-only · Not recorded by default</span>
        <button
          type="button"
          onClick={handleBlockAndLeave}
          className="inline-flex items-center gap-1.5 text-white/90 hover:text-[#FF8F9E] transition-colors"
        >
          <Ban className="w-3.5 h-3.5" />
          Block
        </button>
      </div>

      <div className="flex flex-col items-center text-center max-w-md w-full space-y-6">
        <div className="w-24 h-24 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center font-display text-2xl font-bold">
          {partnerAlias.slice(0, 2).toUpperCase()}
        </div>

        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold">{partnerAlias}</h1>
          <p className="mt-1.5 text-sm text-white/80">{statusMessage}</p>
          {connectionState === 'connected' && (
            <p className="mt-2 font-mono text-lg tabular-nums text-white/95">
              {formatDuration(duration)}
            </p>
          )}
        </div>

        {/* Waveform visualization */}
        <div className="flex items-center justify-center gap-1.5 h-12" aria-hidden="true">
          {[0, 0.15, 0.3, 0.1, 0.45, 0.2, 0.35, 0.05].map((delay, idx) => (
            <span
              key={idx}
              style={{ animationDelay: `${delay}s` }}
              className={`w-1.5 rounded-full bg-white/85 ${
                connectionState === 'connected' ? 'h-10 animate-wave-bar' : 'h-2.5 opacity-40'
              }`}
            />
          ))}
        </div>

        {connectionState === 'setup_required' && (
          <div className="w-full rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-5 text-left text-xs leading-relaxed space-y-2">
            <div className="flex items-center gap-2 font-semibold text-white">
              <ShieldAlert className="w-4 h-4 text-[#FF8F9E]" />
              LiveKit Credentials Required
            </div>
            <p className="text-white/85">
              Set the following server-side variables in Settings → Secrets to activate real WebRTC voice rooms:
            </p>
            <div className="font-mono text-white/95 space-y-0.5">
              {missingVars.map((v) => (
                <div key={v}>• {v}</div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-5">
        {callRecord?.callStatus === 'ringing' && !isCaller ? (
          <>
            <button
              type="button"
              onClick={handleDecline}
              aria-label="Decline call"
              className="w-16 h-16 rounded-full bg-[#E45C65] hover:bg-[#D14851] flex items-center justify-center shadow-lg transition-colors"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handleAccept}
              aria-label="Accept call"
              className="px-7 h-16 rounded-full bg-[#24A06B] hover:bg-[#1E8A5B] font-semibold text-sm flex items-center justify-center shadow-lg transition-colors"
            >
              Accept Audio Call
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleToggleMute}
              disabled={connectionState !== 'connected'}
              aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              className="w-14 h-14 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 flex items-center justify-center transition-colors"
            >
              {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={handleEndCall}
              aria-label="End voice call"
              className="w-16 h-16 rounded-full bg-[#E45C65] hover:bg-[#D14851] flex items-center justify-center shadow-lg transition-colors"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
