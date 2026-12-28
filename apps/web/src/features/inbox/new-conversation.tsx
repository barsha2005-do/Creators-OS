"use client";

import type { ContactDto } from "@postroom/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { Panel } from "@/components/panel";
import { api, ApiError, errorMessage } from "@/lib/api";
import { keys, usePeople } from "@/lib/queries";

function PersonSearch({ error, onPick }: { error: string | undefined; onPick: (person: ContactDto) => void }) {
  const [term, setTerm] = useState("");
  const search = useDeferredValue(term.trim());
  const people = usePeople(search);
  const results = search.length >= 2 ? people.data : undefined;
  return (
    <div>
      <Field label="To" hint="Search by name or handle" error={error}>
        {(control) => (
          <input
            {...control}
            type="search"
            autoComplete="off"
            className="input"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        )}
      </Field>
      {results && (
        <ul className="border-line divide-line mt-2 divide-y rounded-lg border">
          {results.map((person) => (
            <li key={person.handle}>
              <button
                type="button"
                onClick={() => onPick(person)}
                className="hover:bg-sunken w-full px-3 py-2 text-left -outline-offset-2"
              >
                <span className="font-semibold">{person.name}</span>{" "}
                <span className="text-muted text-sm">@{person.handle}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="text-muted px-3 py-2">Nobody found for “{search}”</li>}
        </ul>
      )}
    </div>
  );
}

export function NewConversation() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [person, setPerson] = useState<ContactDto | null>(null);
  const [body, setBody] = useState("");
  const [missingPerson, setMissingPerson] = useState(false);
  const start = useMutation({
    mutationFn: (handle: string) => api<{ id: string }>("/conversations", "POST", { handle, body }),
    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: keys.conversations });
      router.push(`/inbox/${id}`);
    },
  });
  const fields = start.error instanceof ApiError ? start.error.fields : {};

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (person) start.mutate(person.handle);
    else setMissingPerson(true);
  }

  return (
    <Panel title="New message">
      <p className="text-muted -mt-2 mb-4 text-sm">Write to a brand, creator or collaborator on Postroom.</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        {start.isError && Object.keys(fields).length === 0 && (
          <p role="alert" className="text-danger">
            {errorMessage(start.error)}
          </p>
        )}
        {person ? (
          <div className="bg-primary-wash flex items-center justify-between gap-3 rounded-lg py-1 pr-1 pl-3">
            <p className="min-w-0 truncate">
              To <strong>{person.name}</strong> @{person.handle}
            </p>
            <Button variant="quiet" onClick={() => setPerson(null)}>
              Change
            </Button>
          </div>
        ) : (
          <PersonSearch
            error={missingPerson ? "Choose who to write to" : undefined}
            onPick={(picked) => {
              setPerson(picked);
              setMissingPerson(false);
            }}
          />
        )}
        <Field label="Message" error={fields.body}>
          {(control) => (
            <textarea
              {...control}
              rows={5}
              maxLength={4000}
              className="input resize-y"
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
          )}
        </Field>
        <Button type="submit" disabled={start.isPending}>
          Send message
        </Button>
      </form>
    </Panel>
  );
}
