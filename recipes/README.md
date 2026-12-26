# Recipes

A block of `doze.hcl` for each database, queue and tool a project often needs, ready to copy. They are easier to read at
[doze-dev.com/recipes](https://doze-dev.com/recipes/), which is made from this folder.

Each folder is one recipe, and its `doze.hcl` runs as it is. You need
[doze](https://doze-dev.com/docs/start/install/), and nothing else for a container.

```sh
cd recipes/postgres && doze up
```

## What is in a folder

| File | What |
|---|---|
| `doze.hcl` | the tool as a container |
| `installed/doze.hcl` | the same with the tool installed on your computer, where that makes sense. Two recipes have only this one |
| `recipe.md` | at the top the facts (ports, login, what an app is given, the web page), below them the explanation |
| other files | what `doze.hcl` mounts, listed under `files` in `recipe.md` |
| `try.ts` | how the recipe is tried: write something, read it back, fill the web page for its picture |
| `picture.webp` | the tool's own web page, taken by the runner. Not every recipe has one |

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
bun run try mailpit --engine FOLDER --pictures   # and take its picture again
bun run check                           # nothing is wrong or untried; starts nothing
```

The runner uses a container engine and a data folder of its own, so your projects are left alone, and it deletes the
images afterwards. `FOLDER` is the folder `libexec/doze-containers` in an unpacked
[release of doze-containers](https://github.com/doze-dev/doze-containers/releases), doze's container engine, and
`--doze FILE` is for another doze than the one on your `PATH`. For a tool that has to be
installed, `--path FOLDER` says where the program is if it isn't on your `PATH`.

A change to a block, to a file it mounts or to what an app is given needs a new try. A change to the words doesn't.
The maintainers copy the recipes to the website afterwards.

## Held back

A recipe with `held` in its `recipe.md` is written but not on the website, because it couldn't be tried. The line
says why.
