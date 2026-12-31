import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  Flag,
  Handshake,
  MessageSquare,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { BoardTheme } from '../types/chess';
import { AuthUser, ChatMessage, OnlineMatch } from '../types/club';
import { ApiError, clubApi } from '../utils/api';
import { formatMoveSan } from '../utils/notation';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';
import { MatchAnalysisModal } from './MatchAnalysisModal';

interface OnlineMatchBoardProps {
  token: string;
  currentUser: AuthUser;
  match: OnlineMatch;
  boardTheme: BoardTheme;
  soundEnabled: boolean;
  onMatchUpdated: (updated: OnlineMatch) => void;
  onBack: () => void;
}

export const OnlineMatchBoard: React.FC<OnlineMatchBoardProps> = ({
  token,
  currentUser,
  match,
  boardTheme,
  soundEnabled,
  onMatchUpdated,
  onBack,
}) => {
  const { lang, tr } = useLanguage();
  const myColor: 'w' | 'b' = match.whiteUserId === currentUser.id ? 'w' : 'b';
  const [orientation, setOrientation] = useState<'w' | 'b'>(myColor);
  const [submittingMove, setSubmittingMove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const prevMovesLenRef = useRef(match.movesSan.length);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const channelId = `match:${match.id}`;

  useEffect(() => {
    setOrientation(match.whiteUserId === currentUser.id ? 'w' : 'b');
    prevMovesLenRef.current = match.movesSan.length;
  }, [match.id, match.whiteUserId, currentUser.id]);

  useEffect(() => {
    if (match.movesSan.length > prevMovesLenRef.current) {
      playChessSound('move', soundEnabled);
    }
    prevMovesLenRef.current = match.movesSan.length;
  }, [match.movesSan.length, soundEnabled]);

  useEffect(() => {
    let active = true;
    const loadChat = async () => {
      if (document.hidden) return;
      try {
        const res = await clubApi.getChat(token, channelId);
        if (active) setMessages(res.messages);
      } catch {
        // ignore transient poll errors
      }
    };
    loadChat();
    const id = window.setInterval(loadChat, 3000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [token, channelId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const isMyTurn = match.status === 'active' && match.turn === myColor;
  const opponentName = myColor === 'w' ? match.blackName : match.whiteName;
  const opponentOfferedDraw = match.drawOfferBy !== null && match.drawOfferBy !== currentUser.id;
  const iOfferedDraw = match.drawOfferBy === currentUser.id;

  const handleMove = async (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (!isMyTurn || submittingMove) return;
    setError(null);
    setSubmittingMove(true);
    try {
      const res = await clubApi.playMatchMove(token, match.id, { from, to, promotion });
      playChessSound('move', soundEnabled);
      onMatchUpdated(res.match);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : tr('Zug konnte nicht gesendet werden.', 'Could not send move.')
      );
      playChessSound('error', soundEnabled);
    } finally {
      setSubmittingMove(false);
    }
  };

  const handleAction = async (action: 'resign' | 'offer_draw' | 'accept_draw' | 'decline_draw') => {
    setError(null);
    try {
      const res = await clubApi.matchAction(token, match.id, action);
      setConfirmResign(false);
      onMatchUpdated(res.match);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('Aktion fehlgeschlagen.', 'Action failed.'));
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || sendingChat) return;
    setSendingChat(true);
    try {
      const res = await clubApi.sendChat(token, channelId, text);
      setMessages((prev) => [...prev, res.message]);
      setChatInput('');
    } catch {
      // ignore
    } finally {
      setSendingChat(false);
    }
  };

  let statusLabel = isMyTurn
    ? tr('Du bist am Zug', 'Your turn')
    : tr(`${opponentName} ist am Zug`, `${opponentName}'s turn`);
  if (match.status === 'finished') {
    if (match.winner === 'draw') {
      statusLabel = tr(
        `Unentschieden (${match.resultReason || 'Remis'})`,
        `Draw (${match.resultReason || 'Draw'})`
      );
    } else if (match.winner === myColor) {
      statusLabel = tr(
        `Du hast gewonnen! (${match.resultReason || 'Sieg'})`,
        `You won! (${match.resultReason || 'Win'})`
      );
    } else {
      statusLabel = tr(
        `${opponentName} hat gewonnen (${match.resultReason || 'Sieg'})`,
        `${opponentName} won (${match.resultReason || 'Win'})`
      );
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Live Board */}
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 min-h-[36px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {tr('Zurück zu Partien', 'Back to matches')}
          </button>
          <div className="flex items-center gap-2 font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>{match.modeLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{match.timeControl}</span>
          </div>
        </div>

        {/* Opponent Header */}
        <div className="flex items-center justify-between px-1 text-xs">
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {orientation === 'w' ? match.blackName : match.whiteName}{' '}
            <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
              ({orientation === 'w' ? match.blackElo : match.whiteElo} Elo ·{' '}
              {orientation === 'w' ? tr('Schwarz', 'Black') : tr('Weiß', 'White')})
            </span>
          </div>
          {match.status === 'active' &&
            match.turn === (orientation === 'w' ? 'b' : 'w') && (
              <span className="text-[#0F5132] dark:text-emerald-400 font-semibold">
                {tr('Am Zug', 'To move')}
              </span>
            )}
        </div>

        <div className="max-w-[560px] mx-auto">
          <ChessBoard
            fen={match.fen}
            orientation={orientation}
            theme={boardTheme}
            interactive={isMyTurn && !submittingMove}
            allowedColor={myColor}
            lastMove={match.lastMove}
            onMove={handleMove}
          />
        </div>

        {/* Self Footer */}
        <div className="flex items-center justify-between px-1 text-xs">
          <div className="font-semibold text-slate-900 dark:text-slate-100">
            {orientation === 'w' ? match.whiteName : match.blackName}{' '}
            <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
              ({orientation === 'w' ? match.whiteElo : match.blackElo} Elo ·{' '}
              {orientation === 'w' ? tr('Weiß', 'White') : tr('Schwarz', 'Black')})
            </span>
          </div>
          {match.status === 'active' && match.turn === orientation && (
            <span className="text-[#0F5132] dark:text-emerald-400 font-semibold">
              {tr('Am Zug', 'To move')}
            </span>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 p-3 text-xs text-red-800 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {tr('Brett drehen', 'Flip board')}
            </button>

            {match.movesSan.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowAnalysis(true)}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  match.status === 'finished'
                    ? 'text-white bg-[#0F5132] hover:bg-[#0B3E26]'
                    : 'text-[#0F5132] dark:text-emerald-400 bg-[#0F5132]/10 dark:bg-emerald-500/15 hover:bg-[#0F5132]/15'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                {tr('Partie analysieren', 'Analyze game')}
              </button>
            )}
          </div>

          {match.status === 'active' && (
            <div className="flex flex-wrap items-center gap-2">
              {!opponentOfferedDraw && (
                <button
                  type="button"
                  disabled={iOfferedDraw}
                  onClick={() => handleAction('offer_draw')}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-md cursor-pointer"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  {iOfferedDraw
                    ? tr('Remis angeboten', 'Draw offered')
                    : tr('Remis anbieten', 'Offer draw')}
                </button>
              )}

              {!confirmResign ? (
                <button
                  type="button"
                  onClick={() => setConfirmResign(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 rounded-md cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  {tr('Aufgeben', 'Resign')}
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleAction('resign')}
                    className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md cursor-pointer"
                  >
                    {tr('Wirklich aufgeben', 'Confirm resign')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResign(false)}
                    className="min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-md cursor-pointer"
                  >
                    {tr('Abbrechen', 'Cancel')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Match Status, Moves & Live Match Chat */}
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {tr(`Live-Partie #${match.id}`, `Live Match #${match.id}`)} ·{' '}
              {tr(
                `Du spielst ${myColor === 'w' ? 'Weiß' : 'Schwarz'}`,
                `You play ${myColor === 'w' ? 'White' : 'Black'}`
              )}
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {statusLabel}
            </h2>
          </div>

          {opponentOfferedDraw && match.status === 'active' && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 space-y-2.5">
              <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                {tr(
                  `${opponentName} bietet dir Remis an.`,
                  `${opponentName} offers a draw.`
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAction('accept_draw')}
                  className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0B3E26] rounded-md cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {tr('Annehmen', 'Accept')}
                </button>
                <button
                  type="button"
                  onClick={() => handleAction('decline_draw')}
                  className="inline-flex items-center gap-1 min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  {tr('Ablehnen', 'Decline')}
                </button>
              </div>
            </div>
          )}

          {/* Move Notation */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {tr('Zugliste (Deutsch)', 'Move list')}
            </div>
            <div className="min-h-[60px] max-h-[120px] overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F6F7F9] dark:bg-slate-950 p-3 font-mono text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {match.movesSan.length === 0 ? (
                <span className="text-slate-400">
                  {tr('Noch keine Züge gespielt.', 'No moves played yet.')}
                </span>
              ) : (
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {Array.from({ length: Math.ceil(match.movesSan.length / 2) }).map((_, i) => (
                    <span key={i} className="whitespace-nowrap">
                      <span className="text-slate-400">{i + 1}.</span>{' '}
                      {formatMoveSan(match.movesSan[i * 2], lang)}{' '}
                      {match.movesSan[i * 2 + 1]
                        ? formatMoveSan(match.movesSan[i * 2 + 1], lang)
                        : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Live Match Chat */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col h-[340px]">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <MessageSquare className="w-4 h-4 text-[#0F5132] dark:text-emerald-400" />
            {tr(`Partie-Chat mit ${opponentName}`, `Match chat with ${opponentName}`)}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
            {messages.length === 0 ? (
              <div className="text-center text-slate-400 dark:text-slate-500 py-8">
                {tr(
                  'Schreibe deinem Gegner "Viel Erfolg!" oder kommentiere Züge.',
                  'Wish your opponent good luck or comment on moves.'
                )}
              </div>
            ) : (
              messages.map((msg) => {
                const mine = msg.senderId === currentUser.id;
                return (
                  <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[85%] rounded-xl px-3 py-2 leading-relaxed ${
                        mine
                          ? 'bg-[#0F5132] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="break-words">{msg.body}</div>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                      {msg.senderName} ·{' '}
                      {new Date(msg.createdAt).toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={handleSendChat}
            className="p-2.5 border-t border-slate-100 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              maxLength={500}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={tr('Nachricht schreiben…', 'Write a message…')}
              className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F7F9] dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0F5132] dark:focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatInput.trim()}
              aria-label={tr('Senden', 'Send')}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-[#0F5132] hover:bg-[#0B3E26] disabled:opacity-50 text-white cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {showAnalysis && (
        <MatchAnalysisModal
          title={`${match.whiteName} vs. ${match.blackName} (${match.modeLabel})`}
          whiteName={match.whiteName}
          blackName={match.blackName}
          startFen={match.startFen}
          movesSan={match.movesSan}
          defaultOrientation={myColor}
          focusColor={myColor}
          boardTheme={boardTheme}
          onClose={() => setShowAnalysis(false)}
        />
      )}
    </div>
  );
};
