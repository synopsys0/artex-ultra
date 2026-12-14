"""Validation checks that run without network administration privileges."""

import importlib.util
import pathlib
import unittest


SOURCE = pathlib.Path(__file__).with_name("restricted-firewall.py")
SPEC = importlib.util.spec_from_file_location("restricted_firewall", SOURCE)
firewall = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(firewall)


class RestrictedFirewallTests(unittest.TestCase):
    def test_authorized_ranges_are_parsed(self):
        allowed = firewall.networks("192.0.2.8/24, 10.42.0.0/16 2001:db8::/32")
        self.assertEqual([str(item) for item in allowed], ["192.0.2.0/24", "10.42.0.0/16", "2001:db8::/32"])

    def test_wide_or_local_ranges_fail_closed(self):
        for value in ["", "0.0.0.0/0", "::/0", "127.0.0.0/8", "126.0.0.0/7", "169.254.0.0/16"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                firewall.networks(value)

    def test_service_ranges_are_optional(self):
        self.assertEqual(firewall.networks("", required=False), [])


if __name__ == "__main__":
    unittest.main()
