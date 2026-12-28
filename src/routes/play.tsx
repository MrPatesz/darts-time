import {
    ActionIcon,
    Button,
    Group,
    Paper,
    Select,
    Stack,
    Text,
    Title,
    Tooltip,
} from "@mantine/core";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { PageTitle } from "../components/PageTitle";
import { useAppForm } from "../hooks/useAppForm";
import { useConfig } from "../hooks/useConfig";
import { useGame } from "../hooks/useGame";
import { getConfigSchema } from "../schemas/config";
import { getErrorString } from "../utils/getErrorString";

export const Route = createFileRoute("/play")({
    component: RouteComponent,
});

function RouteComponent() {
    const [config, setConfig] = useConfig();
    const { stopGame } = useGame();
    const navigate = useNavigate();

    const form = useAppForm({
        defaultValues: config,
        validators: { onSubmit: getConfigSchema(1) },
        onSubmit: async ({ value }) => {
            setConfig(value);
            stopGame();
            await navigate({ to: "/game" });
        },
    });

    return (
        <form
            style={{ height: "100%" }}
            onSubmit={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void form.handleSubmit();
            }}
        >
            <Stack h={"100%"}>
                <PageTitle title="Play" />
                <Paper>
                    <Stack>
                        <Group>
                            <form.AppField name="startscore">
                                {(field) => (
                                    <field.NumberField
                                        label={"Startscore"}
                                        step={50}
                                        min={101}
                                        max={2501}
                                    />
                                )}
                            </form.AppField>
                            <form.Subscribe selector={(state) => state.values.enableSets}>
                                {(enableSets) => (
                                    <Select
                                        label={"Format"}
                                        value={enableSets ? "Sets" : "Legs"}
                                        data={["Legs", "Sets"]}
                                        onChange={(newValue) => {
                                            if (newValue) {
                                                form.setFieldValue(
                                                    "enableSets",
                                                    newValue === "Sets",
                                                );
                                                if (newValue === "Legs") {
                                                    form.setFieldValue("setsToWin", 1);
                                                }
                                            }
                                        }}
                                    />
                                )}
                            </form.Subscribe>
                        </Group>
                        <Group>
                            <form.Subscribe selector={(state) => state.values.enableSets}>
                                {(enableSets) => (
                                    <>
                                        {enableSets && (
                                            <form.AppField name="setsToWin">
                                                {(field) => (
                                                    <field.NumberField
                                                        label={"First to"}
                                                        min={1}
                                                        max={30}
                                                    />
                                                )}
                                            </form.AppField>
                                        )}
                                        <form.AppField name="legsForSet">
                                            {(field) => (
                                                <field.NumberField
                                                    label={enableSets ? "Legs per set" : "First to"}
                                                    min={1}
                                                    max={30}
                                                />
                                            )}
                                        </form.AppField>
                                    </>
                                )}
                            </form.Subscribe>
                        </Group>
                    </Stack>
                </Paper>
                <form.Field name="profiles" mode="array">
                    {({ state, pushValue, removeValue }) => (
                        <Paper flex={1} pos={"relative"}>
                            <Stack
                                gap={4}
                                p={"xs"}
                                pos={"absolute"}
                                top={0}
                                right={0}
                                bottom={0}
                                left={0}
                                style={{ overflow: "auto" }}
                            >
                                <Group>
                                    <Title order={5} flex={1}>
                                        Profiles
                                    </Title>
                                    <Tooltip label={"Add"}>
                                        <ActionIcon
                                            onClick={() => pushValue({ id: 0, handicap: 0 })}
                                            disabled={state.value.length === 4}
                                            size={"lg"}
                                        >
                                            <IconPlus />
                                        </ActionIcon>
                                    </Tooltip>
                                </Group>
                                <form.Subscribe selector={(d) => d.values.profiles}>
                                    {(profiles) =>
                                        profiles.map((_, index) => (
                                            <Group key={index} align={"top"} gap={4}>
                                                <form.AppField name={`profiles[${index}].id`}>
                                                    {(field) => (
                                                        <field.ProfileField
                                                            disabledIds={profiles.map((p) => p.id)}
                                                        />
                                                    )}
                                                </form.AppField>
                                                <form.AppField name={`profiles[${index}].handicap`}>
                                                    {(field) => (
                                                        <field.NumberField
                                                            flex={0.5}
                                                            prefix={"+"}
                                                            min={0}
                                                            max={1000}
                                                            step={50}
                                                        />
                                                    )}
                                                </form.AppField>
                                                <Tooltip label={"Remove"}>
                                                    <ActionIcon
                                                        onClick={() => removeValue(index)}
                                                        size={"lg"}
                                                    >
                                                        <IconTrash />
                                                    </ActionIcon>
                                                </Tooltip>
                                            </Group>
                                        ))
                                    }
                                </form.Subscribe>
                                {Boolean(state.meta.errors.length) && (
                                    <Text c={"var(--mantine-color-error)"} size={"xs"}>
                                        {getErrorString(state.meta.errors)}
                                    </Text>
                                )}
                            </Stack>
                        </Paper>
                    )}
                </form.Field>
                <Button type={"submit"}>Start</Button>
            </Stack>
        </form>
    );
}
