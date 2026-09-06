import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { startDirectMessage } from "@/lib/solchat.functions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function NewDmDialog() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const start = useServerFn(startDirectMessage);

  const mutation = useMutation({
    mutationFn: (value: string) => start({ data: { query: value } }),
    onSuccess: async (result) => {
      setOpen(false);
      setQuery("");
      await queryClient.invalidateQueries({ queryKey: ["conversations"] });
      navigate({ to: "/dm/$conversationId", params: { conversationId: result.id } });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Start a direct message"
          className="inline-flex size-5 items-center justify-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Plus className="size-3" />
        </button>
      </DialogTrigger>
      <DialogContent className="rounded-sm border-border bg-card">
        <DialogHeader>
          <DialogTitle className="font-display">New direct message</DialogTitle>
          <DialogDescription>
            Enter someone's SolChat handle or their Solana wallet address.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (query.trim()) mutation.mutate(query.trim());
          }}
          className="flex flex-col gap-3"
        >
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="@handle or 7xKX…gAsU"
            className="rounded-sm border-border bg-background font-mono text-sm"
          />
          <Button
            type="submit"
            disabled={!query.trim() || mutation.isPending}
            className="rounded-sm bg-sol-gradient text-primary-foreground hover:opacity-90"
          >
            {mutation.isPending ? "Opening…" : "Open conversation"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
