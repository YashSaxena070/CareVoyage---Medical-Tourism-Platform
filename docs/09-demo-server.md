# 9. Demo server

A closed demonstration with fictional data, for hospitals, partners and investors. It fits on a free server.
**It is not for real patients.** It has no malware scanner, no backups and no second factor, and visitors share the demo accounts.
Production is described in [08-operations.md](08-operations.md).

| | Demo (`compose.demo.yaml`) | Production (`compose.prod.yaml`) |
| --- | --- | --- |
| Data | Fictional, loaded at the first start | Empty |
| Access | One password for the whole website, then the demo accounts | Public, own accounts with second factor |
| Payments | Built-in test gateway, or a Razorpay test key | Razorpay live |
| Emails | None are sent, the website shows the codes itself | Resend or SMTP |
| Memory | Limits add up to 3.7 GB | About 10 GB |

## 9.1 Try it on your own computer

Needs Docker. On Windows use Git Bash.

```bash
bash scripts/demo.sh new localhost
bash scripts/demo.sh up
```

Open <http://localhost:3000>. `bash scripts/demo.sh access` shows the passwords. They are in `.env.demo`, which Git ignores.

## 9.2 Free server at Oracle Cloud

Free offers change. Check [what is always free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) before you begin.

1. **Account.** Register at <https://www.oracle.com/cloud/free/>. A card is normally needed to check your identity. Choose the home region
   with care, it cannot be changed: Mumbai or Hyderabad are close to you.
2. **Server.** Compute → Instances → Create instance:
   * Image: Ubuntu 24.04. Shape: Ampere, `VM.Standard.A1.Flex`, 2 OCPU and 12 GB, marked "Always Free-eligible".
   * Network: a new network with a public subnet and a public IPv4 address.
   * SSH: download the private key and keep it safe.
   * "Out of capacity" means that the region has no free machine at the moment. Try another availability domain or try again later.
3. **Ports.** Networking → your network → security list → add ingress rules for TCP 80 and TCP 443 from `0.0.0.0/0`. Limit port 22 to
   your own address.
4. **Address.** Create a free name at <https://www.duckdns.org>, for example `carevoyage-demo`, and enter the public IP address of the
   server. A domain of your own works too.
5. **Docker.** Connect with `ssh -i <key> ubuntu@<address>`, then:

   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker ubuntu && exit
   ```

6. **Start.** Connect again:

   ```bash
   git clone <address of your repository> carevoyage && cd carevoyage
   bash scripts/demo.sh new carevoyage-demo.duckdns.org
   bash scripts/demo.sh up
   ```

   A private repository asks for your GitHub name and a personal access token that may only read this repository. The first build takes
   a while. The certificate is requested at the first start, so the name from step 4 must already point to the server.

If the address does not answer from outside, but `curl -I http://127.0.0.1` works on the server, a port is still closed. Check step 3
first, then the firewall of the Ubuntu image with `sudo iptables -L -n`.

## 9.3 Show it to somebody

Send the address and the user name `demo` with its password in two separate messages. The browser remembers the door for a week. Inside,
use the accounts and the tour of ten minutes in the [README](../README.md). All of them share the second password.

Tell your visitors:

* Invented data only, no real passports, medical records or email addresses. Every visitor can read the codes that the demo shows.
* Visitors see each other's changes, because they share the accounts.

To close the door for everybody who knows the password, change `GATE_PASSWORD`, `GATE_LOGIN` (`printf 'demo:%s' '<password>' | base64 -w0`)
and `GATE_COOKIE` in `.env.demo`, then run `bash scripts/demo.sh up`.

## 9.4 Everyday work

| | |
| --- | --- |
| New version | `git pull && bash scripts/demo.sh up` |
| Fresh data, for example before a meeting | `bash scripts/demo.sh reset` deletes everything visitors did. The certificate stays |
| State and logs | `bash scripts/demo.sh status`, `bash scripts/demo.sh logs backend` |
| Assistant with a language model | `AI_LLM_ENABLED=true` and `GROQ_API_KEY` in `.env.demo`, then `up`. Questions of visitors go to Groq |
| Razorpay test mode | `PAYMENT_PROVIDER=razorpay` and the `rzp_test_` key in `.env.demo`, then `up`. Live keys are refused |

Oracle may stop free servers that are idle for a week (processor, network and memory all below 20 %). Start the server again in the
Oracle console, the demo starts with it.
