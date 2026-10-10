@extends('errors.minimal')

@section('code', '429')
@section('title', 'Request Limit Exceeded')
@section('message', 'Multiple rapid interactions were received from your workstation. Please pause briefly before retrying.')
