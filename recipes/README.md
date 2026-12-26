# Recipes

A block of `doze.hcl` for each database, queue and tool a project often needs, ready to copy. You read them best at
[doze-dev.com/recipes](https://doze-dev.com/recipes/), which is made from this folder.

Each folder is one recipe, and its `doze.hcl` runs as it is:

```sh
cd recipes/postgres && doze up
```

## What is in a folder

| File | What |
|---|---|
| `doze.hcl` | the tool as a container |
| `installed/doze.hcl` | the same with the tool installed on your computer, where that makes sense |
| `recipe.md` | at the top the facts (ports, login, what an app is given, the web page), below them the words |
| other files | what `doze.hcl` mounts, listed under `files` in `recipe.md` |
| `try.ts` | how the recipe is tried: write something, read it back, fill the web page for its picture |
| `picture.webp` | the tool's own web page, taken by the runner |

`runner/recipe.ts` says what each fact in `recipe.md` means.

## How they are tried

A recipe is on the website only if it passed its last try, and `tried.json` keeps the day and the versions. The runner
starts the block, connects with the variables an app would get, and writes something. It waits until the tool has
fallen asleep by itself, connects again and reads that back. Then it makes the container again from its image, reads
once more, and opens the web page.

```sh
cd recipes
bun install
bun run try postgres --engine FOLDER    # one recipe, or several, or none for all of them
bun run try grafana --engine FOLDER --pictures   # and take its picture again
bun run check                           # nothing is wrong or untried; starts nothing
```

The runner uses a container engine and a data folder of its own, so your projects are left alone, and it deletes the
images afterwards. `FOLDER` is a release of doze-containers, unpacked (its `libexec/doze-containers`), and
`--doze FILE` is for another doze than the one on your `PATH`. For a tool that has to be
installed, `--path FOLDER` says where the program is if it isn't on your `PATH`.

A change to a block, to a file it mounts or to what an app is given needs a new try. A change to the words doesn't.
Afterwards run `bun run recipes` in the website's repository, which copies them there.

## Held back

A recipe with `held` in its `recipe.md` is written but not on the website, because it couldn't be tried. The line
says why.
