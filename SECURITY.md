# Security

## Reporting a vulnerability

Report it privately, through GitHub: open this repository's **Security** tab and choose **Report a vulnerability**. Only
the maintainers see the report. We work out the fix with you there before anything is public, so please do not open an
issue or a pull request for it.

Tell us:

- which example, and the commit you have;
- the output of `doze version`, and the operating system;
- the steps that show the problem, and what somebody could do with it.

## What counts

The examples run on a developer's computer, and people copy from them. The reports that matter most are about:

- an example or a recipe that lets somebody else on the network reach it, or that opens more of the computer than it
  says;
- a download or an image that is not what its block says it is;
- a mistake that becomes a hole when the code is copied into a real program.

If the problem is in a program that an example uses, tell its repository:
[doze](https://github.com/doze-dev/doze/security), [doze-broker](https://github.com/doze-dev/doze-broker/security),
[doze-cloud](https://github.com/doze-dev/doze-cloud/security),
[doze-containers](https://github.com/doze-dev/doze-containers/security), or the maker of the image.

The passwords in the `doze.hcl` files are not a secret: they are for databases that only your own computer can reach.
The AWS module takes any key, and Market's card payments are made up.

## Supported versions

Fixes go to `main`. The examples have no releases.
