import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('validator', Path(__file__).resolve().parents[1] / 'run_all_actor_tests.py')
validator = importlib.util.module_from_spec(spec)
spec.loader.exec_module(validator)


class SchemaValidatorTests(unittest.TestCase):
    def test_array_prefill_enforces_max_items(self):
        with self.assertRaises(ValueError):
            validator.validate_schema({'type': 'array', 'maxItems': 1, 'prefill': ['a', 'b']})

    def test_string_prefill_enforces_max_length(self):
        with self.assertRaises(ValueError):
            validator.validate_schema({'type': 'string', 'maxLength': 2, 'prefill': 'abc'})

    def test_invalid_constraints_fail(self):
        for schema in [{'type': 'array', 'maxItems': -1}, {'type': 'string', 'maxLength': '3'}]:
            with self.subTest(schema=schema), self.assertRaises(ValueError):
                validator.validate_schema(schema)

    def test_duplicate_json_key_fails(self):
        with self.assertRaises(ValueError):
            validator.strict_object([('key', 1), ('key', 2)])

    def test_scalar_defaults_match_type_and_enum(self):
        for schema in [{'type': 'integer', 'default': True}, {'type': 'string', 'enum': ['x'], 'default': 'y'}]:
            with self.subTest(schema=schema), self.assertRaises(ValueError):
                validator.validate_schema(schema)
