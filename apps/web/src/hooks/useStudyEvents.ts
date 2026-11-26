"use client";

import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/auth/auth";

interface StudyEvent {
  event: string;
  data: {
    study_id: string;
    job_id: string;
    stage?: string;
    progress?: number;
    error?: string;
    [key: string]: any;
  };
}

export function useStudyEvents(studyId: string | null, enabled = true) {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isConnectingRef = useRef(false);

  const connect = useCallback(() => {
    if (!studyId || !enabled || isConnectingRef.current) return;

    isConnectingRef.current = true;

    // Use the API base URL
    const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
    const url = `${API_BASE}/api/v1/studies/${studyId}/events`;

    try {
      const eventSource = new EventSource(url, { withCredentials: true });
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        isConnectingRef.current = false;
        console.log(`[SSE] Connected to study ${studyId}`);
      };

      eventSource.onmessage = (event) => {
        try {
          const data: StudyEvent = JSON.parse(event.data);
          handleEvent(data);
        } catch (e) {
          console.error("[SSE] Failed to parse event:", e);
        }
      };

      eventSource.addEventListener("job.queued", (e) => handleEvent(JSON.parse(e.data)));
      eventSource.addEventListener("job.running", (e) => handleEvent(JSON.parse(e.data)));
      eventSource.addEventListener("job.progress", (e) => handleEvent(JSON.parse(e.data)));
      eventSource.addEventListener("job.succeeded", (e) => handleEvent(JSON.parse(e.data)));
      eventSource.addEventListener("job.failed", (e) => handleEvent(JSON.parse(e.data)));

      eventSource.onerror = () => {
        isConnectingRef.current = false;
        eventSource.close();
        scheduleReconnect();
      };
    } catch (e) {
      isConnectingRef.current = false;
      console.error("[SSE] Failed to create EventSource:", e);
      scheduleReconnect();
    }
  }, [studyId, enabled]);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) return;
    reconnectTimeoutRef.current = setTimeout(() => {
      reconnectTimeoutRef.current = null;
      connect();
    }, 3000);
  }, [connect]);

  const handleEvent = useCallback(
    (data: StudyEvent) => {
      // Invalidate studies list to refresh counts/status
      queryClient.invalidateQueries({ queryKey: ["studies"] });

      // If we have a study detail query, update it directly
      if (data.data?.study_id) {
        queryClient.setQueryData(["study", data.data.study_id], (old: any) => {
          if (!old) return old;

          const newData = { ...old };
          newData.job = {
            stage: data.data.stage,
            progress: data.data.progress ?? 0,
          };

          switch (data.event) {
            case "job.queued":
              newData.status = "processing";
              break;
            case "job.running":
              newData.status = "processing";
              break;
            case "job.progress":
              newData.status = "processing";
              break;
            case "job.succeeded":
              newData.status = "draft_ready";
              newData.job = null;
              break;
            case "job.failed":
              newData.status = "failed";
              newData.job = { stage: "failed", progress: 0, error: data.data.error };
              break;
          }

          return newData;
        });
      }
    },
    [queryClient]
  );

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    isConnectingRef.current = false;
  }, []);

  useEffect(() => {
    if (studyId && enabled) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [studyId, enabled, connect, disconnect]);

  return { connect, disconnect };
}

// Hook for multiple studies (worklist)
export function useWorklistEvents(studyIds: string[], enabled = true) {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isConnectingRef = useRef(false);

  const connect = useCallback(() => {
    if (studyIds.length === 0 || !enabled || isConnectingRef.current) return;

    isConnectingRef.current = true;
    const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

    // Create a connection for each study that's still processing
    // For simplicity, we'll use the first study's SSE and invalidate all
    // In production, you might want a dedicated worklist events endpoint
    const studyId = studyIds[0];
    const url = `${API_BASE}/api/v1/studies/${studyId}/events`;

    try {
      const eventSource = new EventSource(url, { withCredentials: true });
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        isConnectingRef.current = false;
      };

      eventSource.onmessage = (event) => {
        try {
          const data: StudyEvent = JSON.parse(event.data);
          queryClient.invalidateQueries({ queryKey: ["studies"] });
        } catch (e) {
          console.error("[SSE] Failed to parse event:", e);
        }
      };

      eventSource.addEventListener("job.queued", () => queryClient.invalidateQueries({ queryKey: ["studies"] }));
      eventSource.addEventListener("job.running", () => queryClient.invalidateQueries({ queryKey: ["studies"] }));
      eventSource.addEventListener("job.progress", () => queryClient.invalidateQueries({ queryKey: ["studies"] }));
      eventSource.addEventListener("job.succeeded", () => queryClient.invalidateQueries({ queryKey: ["studies"] }));
      eventSource.addEventListener("job.failed", () => queryClient.invalidateQueries({ queryKey: ["studies"] }));

      eventSource.onerror = () => {
        isConnectingRef.current = false;
        eventSource.close();
        scheduleReconnect();
      };
    } catch (e) {
      isConnectingRef.current = false;
      scheduleReconnect();
    }
  }, [studyIds, enabled, queryClient]);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) return;
    reconnectTimeoutRef.current = setTimeout(() => {
      reconnectTimeoutRef.current = null;
      connect();
    }, 5000);
  }, [connect]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    isConnectingRef.current = false;
  }, []);

  useEffect(() => {
    if (studyIds.length > 0 && enabled) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [studyIds.join(","), enabled, connect, disconnect]);

  return { connect, disconnect };
}