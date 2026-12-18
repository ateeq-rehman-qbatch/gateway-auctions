"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/features/auth/auth-context";
import { refreshAccessToken, tokenStore } from "@/lib/api";
import { wsBaseUrl } from "@/lib/config";
import type { BidItem, LiveState, PlaceBidResponse } from "./types";


export type Connection = "connecting" | "live" | "reconnecting" | "closed";

type Msg = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function mergeBids(existing: BidItem[], incoming: BidItem[]): BidItem[] {
  const map = new Map<number, BidItem>();
  [...incoming, ...existing].forEach((b) => map.set(b.id, b));
  return [...map.values()].sort((a, b) => b.id - a.id).slice(0, 20);
}

/**
 * Subscribes to ws://.../ws/auctions/{id}/ and keeps a local copy of the live fields.
 * Auto-reconnects with exponential backoff; every (re)connect starts with a fresh snapshot.
 */
export function useAuctionSocket(id: number) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [live, setLive] = useState<LiveState | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const offset = useRef(0); // server clock minus client clock, ms
  const wasHighest = useRef(false);

  const serverNow = useCallback(() => Date.now() + offset.current, []);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;
    let stopped = false;

    const syncClock = (m: Msg) => {
      if (m.server_time) offset.current = Date.parse(m.server_time) - Date.now();
    };

    const handle = (m: Msg) => {
      syncClock(m);
      switch (m.type) {
        case "snapshot":
          wasHighest.current = !!m.you_are_highest;
          setLive({
            status: m.status,
            outcome: m.outcome,
            current_price: m.current_price,
            min_next_bid: m.min_next_bid,
            bid_count: m.bid_count,
            end_time: m.end_time,
            reserve_met: m.reserve_met,
            extended_count: m.extended_count,
            bids: m.bids,
            you_are_highest: !!m.you_are_highest,
          });
          setConnection("live");
          break;
        case "bid_placed": {
          if (wasHighest.current && !m.you_are_highest) {
            toast.warning("You've been outbid", { description: `The new highest bid is £${m.current_price}.` });
          }
          wasHighest.current = !!m.you_are_highest;
          setLive((p) =>
            p && {
              ...p,
              status: m.status,
              current_price: m.current_price,
              min_next_bid: m.min_next_bid,
              bid_count: m.bid_count,
              end_time: m.end_time,
              reserve_met: m.reserve_met,
              extended_count: m.extended_count,
              you_are_highest: !!m.you_are_highest,
              bids: mergeBids(p.bids, [m.bid]),
              lastExtendedAt: m.extended ? Date.now() : p.lastExtendedAt,
            },
          );
          break;
        }
        case "auction_started":
          setLive((p) => p && { ...p, status: m.status, end_time: m.end_time });
          break;
        case "auction_ended": {
          const won = m.outcome === "sold" && wasHighest.current;
          setLive((p) =>
            p && {
              ...p,
              status: "ended",
              outcome: m.outcome,
              current_price: m.current_price,
              final_price: m.final_price,
              winner: m.winner,
              reserve_met: m.reserve_met,
              you_are_highest: false,
              won,
            },
          );
          if (won) toast.success("You won this auction!");
          break;
        }
      }
    };

    const connect = async () => {
      if (stopped) return;
      if (attempt > 0 && tokenStore.refresh) await refreshAccessToken(); // keep the token fresh
      if (stopped) return;
      const token = tokenStore.access;
      ws = new WebSocket(`${wsBaseUrl()}/ws/auctions/${id}/${token ? `?token=${encodeURIComponent(token)}` : ""}`);
      ws.onopen = () => {
        attempt = 0;
      };
      ws.onmessage = (e) => handle(JSON.parse(e.data));
      ws.onerror = () => ws?.close();
      ws.onclose = (ev) => {
        if (stopped) return;
        if (ev.code === 4404) return setConnection("closed");
        setConnection("reconnecting");
        const delay = Math.min(15_000, 1000 * 2 ** attempt) * (0.75 + Math.random() * 0.5);
        attempt += 1;
        timer = setTimeout(connect, delay);
      };
    };

    setConnection("connecting");
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [id, userId]);

  /** Apply the state returned by POST /bids/ immediately (the socket event confirms it). */
  const applyBidResponse = useCallback((res: PlaceBidResponse) => {
    const a = res.auction;
    wasHighest.current = true;
    if (a.server_time) offset.current = Date.parse(a.server_time) - Date.now();
    setLive((p) => ({
      ...(p ?? ({} as LiveState)),
      status: a.status,
      outcome: a.outcome,
      current_price: a.current_price,
      min_next_bid: a.min_next_bid,
      bid_count: a.bid_count,
      end_time: a.end_time,
      reserve_met: a.reserve_met,
      extended_count: a.extended_count,
      you_are_highest: true,
      bids: mergeBids(p?.bids ?? [], [res.bid]),
    }));
  }, []);

  return { live, connection, serverNow, applyBidResponse };
}
