import { Button, Center, Loader, Stack, Text } from "@mantine/core";
import { QueryClient, QueryClientProvider, useQueries } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { historyQueryOptions, profilesQueryOptions } from "../db/queries";

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: Infinity,
            refetchOnWindowFocus: false,
            retry: false,
        },
        mutations: {
            retry: false,
        },
    },
});

const DatabaseGate = ({ children }: { children: ReactNode }) => {
    const [profilesQuery, historyQuery] = useQueries({
        queries: [profilesQueryOptions, historyQueryOptions],
    });

    const error = profilesQuery.error ?? historyQuery.error;

    if (error) {
        return (
            <Center h={"100dvh"} w={"100dvw"} p={"md"}>
                <Stack align={"center"}>
                    <Text>
                        Failed to initialize local database:{" "}
                        {error instanceof Error ? error.message : "Unknown error."}
                    </Text>
                    <Button
                        onClick={() => {
                            void Promise.all([profilesQuery.refetch(), historyQuery.refetch()]);
                        }}
                    >
                        Retry
                    </Button>
                </Stack>
            </Center>
        );
    }

    if (profilesQuery.isPending || historyQuery.isPending) {
        return (
            <Center h={"100dvh"} w={"100dvw"}>
                <Loader />
            </Center>
        );
    }

    return <>{children}</>;
};

export const DatabaseProvider = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
        <DatabaseGate>{children}</DatabaseGate>
    </QueryClientProvider>
);
