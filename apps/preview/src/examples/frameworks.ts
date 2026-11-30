import type { Framework, GeneratedFile, StyleSystem } from "@pixeltocode/schema";

export interface Example {
  framework: Framework;
  style: StyleSystem;
  entry: string;
  files: GeneratedFile[];
}

/** React with a subcomponent, state, an SCSS stylesheet with nesting and a partial. */
export const REACT_SCSS: Example = {
  framework: "react",
  style: "scss",
  entry: "src/components/InviteCard/InviteCard.tsx",
  files: [
    {
      path: "src/components/InviteCard/InviteCard.tsx",
      content: `import { useState } from "react";
import { MemberRow } from "../MemberRow/MemberRow";
import "./InviteCard.scss";

export interface InviteCardProps {
  workspace?: string;
}

export function InviteCard({ workspace = "Fieldnote Studio" }: InviteCardProps) {
  const [members, setMembers] = useState<string[]>(["Maya Okafor", "Jonas Lindqvist"]);
  const [email, setEmail] = useState("");
  return (
    <section className="card">
      <h2>Invite to {workspace}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (email) setMembers((m) => [...m, email]);
          setEmail("");
        }}
      >
        <label>
          Email address
          <input value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit">Send invite</button>
      </form>
      <ul>
        {members.map((name) => (
          <MemberRow key={name} name={name} />
        ))}
      </ul>
      <p className="count">{members.length} members</p>
    </section>
  );
}
`,
    },
    {
      path: "src/components/InviteCard/_tokens.scss",
      content: `$ink: rgb(17, 18, 16);\n`,
    },
    {
      path: "src/components/InviteCard/InviteCard.scss",
      content: `@use "tokens" as t;
.card {
  padding: 24px;
  h2 { margin: 0; color: t.$ink; }
}
`,
    },
    {
      path: "src/components/MemberRow/MemberRow.tsx",
      content: `interface MemberRowProps { name: string }

export function MemberRow({ name }: MemberRowProps) {
  return <li className="row">{name}</li>;
}
`,
    },
  ],
};

/** Vue with script setup, a child component, props, state and scoped SCSS. */
export const VUE_SCSS: Example = {
  framework: "vue",
  style: "scss",
  entry: "src/components/InviteCard/InviteCard.vue",
  files: [
    {
      path: "src/components/InviteCard/InviteCard.vue",
      content: `<script setup lang="ts">
import { computed, ref } from "vue";
import MemberRow from "../MemberRow/MemberRow.vue";

const members = ref<string[]>(["Maya Okafor", "Jonas Lindqvist"]);
const email = ref("");
const count = computed(() => \`\${members.value.length} members\`);

function invite() {
  if (email.value) members.value.push(email.value);
  email.value = "";
}
</script>

<template>
  <section class="card">
    <h2>Invite members</h2>
    <form @submit.prevent="invite">
      <label>Email address <input v-model="email" /></label>
      <button type="submit">Send invite</button>
    </form>
    <ul>
      <MemberRow v-for="name in members" :key="name" :name="name" />
    </ul>
    <p class="count">{{ count }}</p>
  </section>
</template>

<style scoped lang="scss">
.card {
  padding: 24px;
  h2 { margin: 0; color: rgb(17, 18, 16); }
}
</style>
`,
    },
    {
      path: "src/components/MemberRow/MemberRow.vue",
      content: `<script setup lang="ts">
defineProps<{ name: string }>();
</script>

<template>
  <li class="row">{{ name }}</li>
</template>
`,
    },
  ],
};

/** A plain page with a linked stylesheet and a script that waits for DOMContentLoaded. */
export const HTML_CSS: Example = {
  framework: "html",
  style: "css",
  entry: "index.html",
  files: [
    {
      path: "index.html",
      content: `<!doctype html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <main class="card">
      <h2>Invite members</h2>
      <button type="button" id="add">Add member</button>
      <button type="button" onclick="document.getElementById('count').textContent = '0'">Clear</button>
      <p class="count"><span id="count">2</span> members</p>
    </main>
    <script src="script.js"></script>
  </body>
</html>
`,
    },
    { path: "styles.css", content: `.card h2 { color: rgb(17, 18, 16); }\n` },
    {
      path: "script.js",
      content: `document.addEventListener("DOMContentLoaded", () => {
  const count = document.getElementById("count");
  document.getElementById("add").addEventListener("click", () => {
    count.textContent = String(Number(count.textContent) + 1);
  });
});
`,
    },
  ],
};

/** Tailwind utilities, styled by the bundled browser build of Tailwind. */
export const REACT_TAILWIND: Example = {
  framework: "react",
  style: "tailwind",
  entry: "src/components/Banner/Banner.tsx",
  files: [
    {
      path: "src/components/Banner/Banner.tsx",
      content: `export function Banner() {
  return <h2 className="p-6 text-[rgb(17,18,16)] font-semibold">Tailwind banner</h2>;
}
`,
    },
  ],
};

/** A React component that throws while rendering. */
export const REACT_THROWS: Example = {
  framework: "react",
  style: "css",
  entry: "src/components/Broken/Broken.tsx",
  files: [
    {
      path: "src/components/Broken/Broken.tsx",
      content: `export function Broken(): never {
  throw new Error("Broken on purpose");
}
`,
    },
  ],
};

/** SCSS split into partials: the partial only compiles inside the file that uses it. */
export const ANGULAR_SCSS_PARTIALS: Example = {
  framework: "angular",
  style: "scss",
  entry: "src/app/title-card/title-card.component.ts",
  files: [
    {
      path: "src/app/title-card/title-card.component.ts",
      content: `import { Component } from "@angular/core";

@Component({
  selector: "app-title-card",
  template: "<section class=\\"card\\"><h2>Title card</h2></section>",
  styleUrl: "./title-card.component.scss",
})
export class TitleCardComponent {}
`,
    },
    { path: "src/app/title-card/_tokens.scss", content: "$ink: rgb(17, 18, 16);\n" },
    {
      path: "src/app/title-card/_heading.scss",
      content: "h2 { margin: 0; color: $ink; }\n",
    },
    {
      path: "src/app/title-card/title-card.component.scss",
      content: '@import "tokens";\n@import "heading";\n.card { padding: 24px; }\n',
    },
  ],
};
